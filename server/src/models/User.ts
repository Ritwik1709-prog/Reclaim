import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  ACCOUNT_STATUSES,
  USER_AFFILIATIONS,
  USER_ROLES,
  type AccountStatus,
  type UserAffiliation,
  type UserRole
} from '../types/domain.js';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  fullName: string;
  email?: string;
  guardId?: string;
  passwordHash: string;
  role: UserRole;
  affiliation: UserAffiliation;
  campusIdNumber?: string;
  department?: string;
  phoneNumber?: string;
  status: AccountStatus;
  suspensionReason?: string;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      maxlength: 160
    },
    guardId: { type: String, trim: true, uppercase: true, maxlength: 40 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user', required: true },
    affiliation: { type: String, enum: USER_AFFILIATIONS, default: 'student', required: true },
    campusIdNumber: { type: String, trim: true, maxlength: 40 },
    department: { type: String, trim: true, maxlength: 80 },
    phoneNumber: { type: String, trim: true, maxlength: 24 },
    status: { type: String, enum: ACCOUNT_STATUSES, default: 'active', required: true },
    suspensionReason: { type: String, trim: true, maxlength: 300 },
    lastLoginAt: { type: Date }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ guardId: 1 }, { unique: true, sparse: true });

export const UserModel: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);
