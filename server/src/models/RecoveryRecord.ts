import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { RECOVERY_STATUSES, type RecoveryStatus } from '../types/domain.js';
import type { IEncryptedField } from './PrivateEvidence.js';

export interface IRecoveryRecord extends Document {
  _id: mongoose.Types.ObjectId;
  claimId: mongoose.Types.ObjectId;
  foundReportId: mongoose.Types.ObjectId;
  lostReportId?: mongoose.Types.ObjectId;
  claimantId: mongoose.Types.ObjectId;
  finderId: mongoose.Types.ObjectId;
  status: RecoveryStatus;
  handoverInstructions: string;
  collectionPoint?: string;
  codeHash: string;
  codeEncrypted: IEncryptedField;
  codeExpiresAt: Date;
  failedAttempts: number;
  maxAttempts: number;
  confirmedByUserId?: mongoose.Types.ObjectId;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const encryptedFieldSchema = new Schema<IEncryptedField>(
  {
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    ciphertext: { type: String, required: true }
  },
  { _id: false }
);

const recoveryRecordSchema = new Schema<IRecoveryRecord>(
  {
    claimId: { type: Schema.Types.ObjectId, ref: 'Claim', required: true, unique: true },
    foundReportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true, index: true },
    lostReportId: { type: Schema.Types.ObjectId, ref: 'Report' },
    claimantId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    finderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: RECOVERY_STATUSES, default: 'pending', required: true },
    handoverInstructions: { type: String, required: true, trim: true, maxlength: 500 },
    collectionPoint: { type: String, trim: true, maxlength: 160 },
    codeHash: { type: String, required: true },
    codeEncrypted: { type: encryptedFieldSchema, required: true },
    codeExpiresAt: { type: Date, required: true },
    failedAttempts: { type: Number, default: 0, required: true },
    maxAttempts: { type: Number, default: 5, required: true },
    confirmedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    completedAt: { type: Date }
  },
  { timestamps: true }
);

recoveryRecordSchema.index({ status: 1, completedAt: -1 });

export const RecoveryRecordModel: Model<IRecoveryRecord> =
  mongoose.models.RecoveryRecord ||
  mongoose.model<IRecoveryRecord>('RecoveryRecord', recoveryRecordSchema);
