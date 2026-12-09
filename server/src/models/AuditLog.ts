import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IAuditLog extends Document {
  _id: mongoose.Types.ObjectId;
  actorId?: mongoose.Types.ObjectId;
  actorRole?: string;
  action: string;
  entityType: 'user' | 'report' | 'match' | 'claim' | 'recovery' | 'system';
  entityId?: mongoose.Types.ObjectId;
  outcome: 'success' | 'failure' | 'blocked';
  metadata: Record<string, unknown>;
  requestId?: string;
  ipAddress?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String, maxlength: 30 },
    action: { type: String, required: true, maxlength: 80, index: true },
    entityType: {
      type: String,
      enum: ['user', 'report', 'match', 'claim', 'recovery', 'system'],
      required: true
    },
    entityId: { type: Schema.Types.ObjectId, index: true },
    outcome: { type: String, enum: ['success', 'failure', 'blocked'], required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    requestId: { type: String, maxlength: 64 },
    ipAddress: { type: String, maxlength: 80 }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
