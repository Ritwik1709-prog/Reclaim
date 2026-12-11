import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { CLAIM_STATUSES, type ClaimStatus } from '../types/domain.js';
import type { IEncryptedField } from './PrivateEvidence.js';

export interface IClaimPromptResponse {
  promptId: string;
  question: string;
  matched: boolean;
  matchType?: 'exact' | 'semantic' | 'fuzzy' | 'none';
  confidence?: number;
  submittedAnswerEncrypted?: IEncryptedField;
}

export interface IClaim extends Document {
  _id: mongoose.Types.ObjectId;
  foundReportId: mongoose.Types.ObjectId;
  lostReportId?: mongoose.Types.ObjectId;
  matchId?: mongoose.Types.ObjectId;
  claimantId: mongoose.Types.ObjectId;
  finderId: mongoose.Types.ObjectId;
  status: ClaimStatus;
  promptResponses: IClaimPromptResponse[];
  automatedCheck: {
    totalPrompts: number;
    matchedPrompts: number;
    verificationRatio: number;
    inconsistencyFlags: string[];
  };
  supportingEvidenceEncrypted: IEncryptedField;
  privateAttachment?: {
    fileId: string;
    mimeType: string;
    sizeBytes: number;
  };
  reviewerId?: mongoose.Types.ObjectId;
  reviewNote?: string;
  disputeReason?: string;
  attemptNumber: number;
  reviewedAt?: Date;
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

const claimPromptResponseSchema = new Schema<IClaimPromptResponse>(
  {
    promptId: { type: String, required: true },
    question: { type: String, required: true },
    matched: { type: Boolean, required: true },
    matchType: { type: String, enum: ['exact', 'semantic', 'fuzzy', 'none'] },
    confidence: { type: Number, min: 0, max: 1 },
    submittedAnswerEncrypted: { type: encryptedFieldSchema }
  },
  { _id: false }
);

const claimSchema = new Schema<IClaim>(
  {
    foundReportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true },
    lostReportId: { type: Schema.Types.ObjectId, ref: 'Report' },
    matchId: { type: Schema.Types.ObjectId, ref: 'Match' },
    claimantId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    finderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: CLAIM_STATUSES, default: 'submitted', required: true },
    promptResponses: { type: [claimPromptResponseSchema], default: [] },
    automatedCheck: {
      totalPrompts: { type: Number, required: true, default: 0 },
      matchedPrompts: { type: Number, required: true, default: 0 },
      verificationRatio: { type: Number, required: true, default: 0 },
      inconsistencyFlags: { type: [String], default: [] }
    },
    supportingEvidenceEncrypted: { type: encryptedFieldSchema, required: true },
    privateAttachment: {
      fileId: { type: String },
      mimeType: { type: String },
      sizeBytes: { type: Number }
    },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewNote: { type: String, trim: true, maxlength: 500 },
    disputeReason: { type: String, trim: true, maxlength: 500 },
    attemptNumber: { type: Number, required: true, default: 1 },
    reviewedAt: { type: Date },
    completedAt: { type: Date }
  },
  { timestamps: true }
);

// Prevent duplicate active claims from the same claimant on the same found report
claimSchema.index(
  { foundReportId: 1, claimantId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['submitted', 'under_review', 'approved', 'disputed'] }
    }
  }
);
claimSchema.index({ claimantId: 1, status: 1, createdAt: -1 });
claimSchema.index({ finderId: 1, status: 1, createdAt: -1 });
claimSchema.index({ foundReportId: 1, status: 1 });

export const ClaimModel: Model<IClaim> =
  mongoose.models.Claim || mongoose.model<IClaim>('Claim', claimSchema);
