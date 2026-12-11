import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

async function getFreePort() {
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
        reject(new Error('Could not allocate free port'));
      }
    });
  });
}

async function waitForHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function waitForPort(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await new Promise((resolve) => {
      const s = net.connect(port, '127.0.0.1');
      s.once('connect', () => {
        s.destroy();
        resolve(true);
      });
      s.once('error', () => {
        s.destroy();
        resolve(false);
      });
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for port ${port}`);
}

async function main() {
  const mongoPort = await getFreePort();
  const apiPort = await getFreePort();
  const webPort = await getFreePort();

  const dbPath = await fs.mkdtemp(path.join(os.tmpdir(), 'reclaim-e2e-mongo-'));
  const uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'reclaim-e2e-uploads-'));

  const procs = [];

  const cleanup = async () => {
    for (const p of procs.reverse()) {
      try {
        p.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
    await new Promise((r) => setTimeout(r, 500));
    await fs.rm(dbPath, { recursive: true, force: true });
    await fs.rm(uploadDir, { recursive: true, force: true });
  };

  try {
    let mongoUri = process.env.E2E_MONGODB_URI;
    if (!mongoUri) {
      console.log(`Starting isolated mongod on port ${mongoPort}...`);
      const mongod = spawn(
        'mongod',
        ['--dbpath', dbPath, '--port', String(mongoPort), '--bind_ip', '127.0.0.1', '--quiet'],
        { stdio: 'ignore' }
      );
      procs.push(mongod);
      await waitForPort(mongoPort);
      mongoUri = `mongodb://127.0.0.1:${mongoPort}/reclaim_e2e`;
    } else {
      console.log('Using external E2E_MONGODB_URI for Playwright runner...');
    }

    console.log(`Starting RECLAIM API server on port ${apiPort}...`);
    const apiProc = spawn(
      process.execPath,
      ['--import', 'tsx', 'server/src/index.ts'],
      {
        env: {
          ...process.env,
          NODE_ENV: 'test',
          PORT: String(apiPort),
          HOST: '127.0.0.1',
          MONGODB_URI: mongoUri,
          CLIENT_ORIGIN: `http://127.0.0.1:${webPort}`,
          UPLOAD_DIR: uploadDir,
          COOKIE_SECURE: 'false',
          COOKIE_SAME_SITE: 'lax'
        },
        stdio: 'inherit'
      }
    );
    procs.push(apiProc);
    await waitForHttp(`http://127.0.0.1:${apiPort}/api/v1/ready`);

    console.log(`Starting RECLAIM Vite frontend on port ${webPort}...`);
    const viteProc = spawn(
      process.execPath,
      ['node_modules/vite/bin/vite.js', 'client', '--port', String(webPort), '--host', '127.0.0.1'],
      {
        env: {
          ...process.env,
          VITE_API_BASE_URL: `http://127.0.0.1:${apiPort}/api/v1`
        },
        stdio: 'inherit'
      }
    );
    procs.push(viteProc);
    await waitForHttp(`http://127.0.0.1:${webPort}/`);
    // Pre-warm key SPA modules so Vite dep optimization settles before Playwright runs
    await Promise.allSettled([
      fetch(`http://127.0.0.1:${webPort}/src/main.tsx`),
      fetch(`http://127.0.0.1:${webPort}/src/pages/RegisterPage.tsx`),
      fetch(`http://127.0.0.1:${webPort}/src/pages/ExplorePage.tsx`)
    ]);
    await new Promise((r) => setTimeout(r, 1200));

    console.log('Executing Playwright end-to-end tests...');
    const pwExit = await new Promise((resolve) => {
      const pw = spawn(
        process.execPath,
        ['node_modules/@playwright/test/cli.js', 'test'],
        {
          env: {
            ...process.env,
            E2E_BASE_URL: `http://127.0.0.1:${webPort}`
          },
          stdio: 'inherit'
        }
      );
      pw.on('exit', (code) => resolve(code ?? 1));
    });

    await cleanup();
    process.exit(pwExit);
  } catch (err) {
    console.error('E2E runner failed:', err);
    await cleanup();
    process.exit(1);
  }
}

main();
