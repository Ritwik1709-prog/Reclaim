import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IPasswordResetOtp extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  email: string;
  otpHmac: string;
  resetTokenHash?: string;
  attempts: number;
  verifiedAt?: Date;
  usedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const passwordResetOtpSchema = new Schema<IPasswordResetOtp>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    otpHmac: { type: String, required: true },
    resetTokenHash: { type: String },
    attempts: { type: Number, required: true, default: 0, min: 0 },
    verifiedAt: { type: Date },
    usedAt: { type: Date },
    expiresAt: { type: Date, required: true }
  },
  {
    timestamps: true,
    collection: 'password_reset_otps'
  }
);

passwordResetOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passwordResetOtpSchema.index({ email: 1, usedAt: 1, expiresAt: 1 });

export const PasswordResetOtpModel: Model<IPasswordResetOtp> =
  mongoose.models.PasswordResetOtp ||
  mongoose.model<IPasswordResetOtp>('PasswordResetOtp', passwordResetOtpSchema);
