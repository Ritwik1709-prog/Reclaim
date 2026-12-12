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

async function ensureSparseUserEmailIndex(): Promise<void> {
  try {
    const db = mongoose.connection.db;
    if (!db) return;
    const collections = await db.listCollections({ name: 'users' }).toArray();
    if (collections.length === 0) return;

    const collection = db.collection('users');
    const indexes = await collection.indexes();
    const legacyEmailIdx = indexes.find(
      (idx) =>
        idx.name === 'email_1' &&
        idx.unique === true &&
        !idx.sparse &&
        !idx.partialFilterExpression
    );
    if (legacyEmailIdx) {
      await collection.dropIndex('email_1');
      await collection.createIndex({ email: 1 }, { unique: true, sparse: true });
      logger.info('Migrated users.email_1 index to sparse unique index');
    }
  } catch (err) {
    logger.warn('Could not inspect or migrate users.email_1 index', {
      error: err instanceof Error ? err.message : String(err)
    });
  }
}

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  await ensureSrvDnsIfNeeded(uri);
  const conn = await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000
  });
  await ensureSparseUserEmailIndex();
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
