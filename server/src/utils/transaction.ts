import type mongoose from 'mongoose';
import mongooseLib from 'mongoose';
import { supportsTransactions } from '../config/db.js';

/**
 * Executes an operation inside a MongoDB ACID transaction when connected to a replica set,
 * or directly when running on a standalone development/test instance.
 */
export async function runInTransaction<T>(
  operation: (session: mongoose.ClientSession | undefined) => Promise<T>
): Promise<T> {
  if (!supportsTransactions()) {
    return operation(undefined);
  }

  const session = await mongooseLib.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
