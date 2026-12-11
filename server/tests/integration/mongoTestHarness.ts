import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        const port = addr.port;
        server.close(() => resolve(port));
      } else {
        reject(new Error('Could not allocate free TCP port'));
      }
    });
  });
}

async function waitForPort(port: number, host = '127.0.0.1', timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const connected = await new Promise<boolean>((resolve) => {
      const socket = net.connect(port, host);
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
    });
    if (connected) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for mongod on ${host}:${port}`);
}

export interface TestMongoInstance {
  uri: string;
  stop: () => Promise<void>;
}

export async function startTestMongo(dbName = 'reclaim_test'): Promise<TestMongoInstance> {
  if (process.env.TEST_MONGODB_URI) {
    return {
      uri: process.env.TEST_MONGODB_URI,
      stop: async () => { }
    };
  }

  const port = await getFreePort();
  const dbPath = await fs.mkdtemp(path.join(os.tmpdir(), 'reclaim-mongo-'));
  const proc: ChildProcess = spawn(
    'mongod',
    ['--dbpath', dbPath, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'],
    { stdio: 'ignore' }
  );

  let exitedEarly = false;
  proc.once('exit', () => {
    exitedEarly = true;
  });

  try {
    await waitForPort(port);
    if (exitedEarly) {
      throw new Error('mongod exited unexpectedly before becoming ready');
    }
  } catch (err) {
    proc.kill();
    await fs.rm(dbPath, { recursive: true, force: true });
    throw err;
  }

  return {
    uri: `mongodb://127.0.0.1:${port}/${dbName}`,
    stop: async () => {
      proc.kill('SIGTERM');
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          proc.kill('SIGKILL');
          resolve();
        }, 3000);
        proc.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      await fs.rm(dbPath, { recursive: true, force: true });
    }
  };
}
