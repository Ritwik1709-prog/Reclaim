import dns from 'node:dns';
import { promises as dnsPromises } from 'node:dns';
import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

let isTransactionSupported: boolean | null = null;

async function ensureSrvDnsIfNeeded(uri: string): Promise<void> {
  if (!uri.startsWith('mongodb+srv://')) return;
  try {
    const parsed = new URL(uri);
    const srvName = `_mongodb._tcp.${parsed.hostname}`;
    await dnsPromises.resolveSrv(srvName);
  } catch {
    // Some local/campus resolvers refuse SRV lookups (querySrv ECONNREFUSED).
    // Fall back to public resolvers only when the system resolver cannot resolve the SRV record.
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  await ensureSrvDnsIfNeeded(uri);
  const conn = await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000
  });
  isTransactionSupported = await detectReplicaSet();
  logger.info('Connected to MongoDB', {
    dbName: conn.connection.name,
    transactionsSupported: isTransactionSupported
  });
  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  isTransactionSupported = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function detectReplicaSet(): Promise<boolean> {
  try {
    const adminDb = mongoose.connection.db?.admin();
    if (!adminDb) return false;
    const info = await adminDb.command({ hello: 1 });
    return Boolean(info.setName) || info.msg === 'isdbgrid';
  } catch {
    return false;
  }
}

export function supportsTransactions(): boolean {
  return Boolean(isTransactionSupported);
}
