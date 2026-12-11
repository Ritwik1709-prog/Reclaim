import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IVerificationPrompt {
  promptId: string;
  question: string;
  answerHash: string;
  answerEncrypted?: IEncryptedField;
}

export interface IEncryptedField {
  iv: string;
  authTag: string;
  ciphertext: string;
}

export interface IPrivateEvidence extends Document {
  _id: mongoose.Types.ObjectId;
  reportId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  confidentialNotesEncrypted?: IEncryptedField;
  verificationPrompts: IVerificationPrompt[];
  privateImage?: {
    fileId: string;
    mimeType: string;
    sizeBytes: number;
  };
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

const verificationPromptSchema = new Schema<IVerificationPrompt>(
  {
    promptId: { type: String, required: true },
    question: { type: String, required: true, trim: true, minlength: 5, maxlength: 240 },
    answerHash: { type: String, required: true },
    answerEncrypted: { type: encryptedFieldSchema }
  },
  { _id: false }
);

const privateEvidenceSchema = new Schema<IPrivateEvidence>(
  {
    reportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true, unique: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    confidentialNotesEncrypted: { type: encryptedFieldSchema },
    verificationPrompts: { type: [verificationPromptSchema], default: [] },
    privateImage: {
      fileId: { type: String },
      mimeType: { type: String },
      sizeBytes: { type: Number }
    }
  },
  { timestamps: true }
);

export const PrivateEvidenceModel: Model<IPrivateEvidence> =
  mongoose.models.PrivateEvidence ||
  mongoose.model<IPrivateEvidence>('PrivateEvidence', privateEvidenceSchema);
