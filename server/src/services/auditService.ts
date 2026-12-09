import mongoose from 'mongoose';
import { AuditLogModel } from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

export interface RecordAuditParams {
  actorId?: string;
  actorRole?: string;
  action: string;
  entityType: 'user' | 'report' | 'match' | 'claim' | 'recovery' | 'system';
  entityId?: string;
  outcome: 'success' | 'failure' | 'blocked';
  metadata?: Record<string, unknown>;
  requestId?: string;
  ipAddress?: string;
}

export async function recordAudit(params: RecordAuditParams): Promise<void> {
  try {
    await AuditLogModel.create({
      actorId:
        params.actorId && mongoose.isValidObjectId(params.actorId)
          ? new mongoose.Types.ObjectId(params.actorId)
          : undefined,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId:
        params.entityId && mongoose.isValidObjectId(params.entityId)
          ? new mongoose.Types.ObjectId(params.entityId)
          : undefined,
      outcome: params.outcome,
      metadata: params.metadata ?? {},
      requestId: params.requestId,
      ipAddress: params.ipAddress
    });
  } catch (err) {
    logger.warn('Failed to persist audit log entry', {
      action: params.action,
      error: err instanceof Error ? err.message : String(err)
    });
  }
}
