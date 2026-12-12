import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IRegistrationOtp extends Document {
  _id: mongoose.Types.ObjectId;
  email: string;
  otpHmac: string;
  verificationTokenHash?: string;
  attempts: number;
  verifiedAt?: Date;
  usedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const registrationOtpSchema = new Schema<IRegistrationOtp>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    otpHmac: { type: String, required: true },
    verificationTokenHash: { type: String },
    attempts: { type: Number, required: true, default: 0, min: 0 },
    verifiedAt: { type: Date },
    usedAt: { type: Date },
    expiresAt: { type: Date, required: true }
  },
  {
    timestamps: true,
    collection: 'registration_otps'
  }
);

registrationOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
registrationOtpSchema.index({ email: 1, usedAt: 1, expiresAt: 1 });

export const RegistrationOtpModel: Model<IRegistrationOtp> =
  mongoose.models.RegistrationOtp ||
  mongoose.model<IRegistrationOtp>('RegistrationOtp', registrationOtpSchema);
