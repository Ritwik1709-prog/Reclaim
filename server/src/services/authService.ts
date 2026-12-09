import { env } from '../config/env.js';
import { SessionModel } from '../models/Session.js';
import { UserModel, type IUser } from '../models/User.js';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword
} from '../utils/crypto.js';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

export interface PublicUserDTO {
  id: string;
  fullName: string;
  email: string;
  role: 'user' | 'admin';
  affiliation: string;
  campusIdNumber?: string;
  department?: string;
  phoneNumber?: string;
  status: 'active' | 'suspended';
  lastLoginAt?: Date;
  createdAt: Date;
}

export function toUserDTO(user: IUser): PublicUserDTO {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    affiliation: user.affiliation,
    campusIdNumber: user.campusIdNumber,
    department: user.department,
    phoneNumber: user.phoneNumber,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt
  };
}

export async function registerUser(
  input: {
    fullName: string;
    email: string;
    password: string;
    affiliation: 'student' | 'faculty' | 'staff' | 'security';
    campusIdNumber?: string;
    department?: string;
    phoneNumber?: string;
  },
  meta: { userAgent?: string; ipAddress?: string; requestId?: string }
) {
  const existing = await UserModel.findOne({ email: input.email.toLowerCase() }).lean();
  if (existing) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_IN_USE');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.create({
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    passwordHash,
    role: 'user', // Administrative privileges are never granted via public registration
    affiliation: input.affiliation,
    campusIdNumber: input.campusIdNumber,
    department: input.department,
    phoneNumber: input.phoneNumber,
    status: 'active',
    lastLoginAt: new Date()
  });

  const rawToken = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  await SessionModel.create({
    userId: user._id,
    tokenHash: sha256Hex(rawToken),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt
  });

  await recordAudit({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'user.register',
    entityType: 'user',
    entityId: user._id.toString(),
    outcome: 'success',
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { user: toUserDTO(user), sessionToken: rawToken, expiresAt };
}

export async function loginUser(
  input: { email: string; password: string },
  meta: { userAgent?: string; ipAddress?: string; requestId?: string }
) {
  const user = await UserModel.findOne({ email: input.email.toLowerCase() }).select(
    '+passwordHash'
  );

  // Generic error message prevents account enumeration
  if (!user) {
    await recordAudit({
      action: 'user.login',
      entityType: 'user',
      outcome: 'failure',
      metadata: { reason: 'invalid_credentials' },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress
    });
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    await recordAudit({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: 'user.login',
      entityType: 'user',
      entityId: user._id.toString(),
      outcome: 'failure',
      metadata: { reason: 'invalid_password' },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress
    });
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.status === 'suspended') {
    await recordAudit({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: 'user.login',
      entityType: 'user',
      entityId: user._id.toString(),
      outcome: 'blocked',
      metadata: { reason: 'account_suspended' },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress
    });
    throw new ForbiddenError(
      'This account has been suspended by campus administration.',
      'ACCOUNT_SUSPENDED'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const rawToken = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  await SessionModel.create({
    userId: user._id,
    tokenHash: sha256Hex(rawToken),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt
  });

  await recordAudit({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'user.login',
    entityType: 'user',
    entityId: user._id.toString(),
    outcome: 'success',
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { user: toUserDTO(user), sessionToken: rawToken, expiresAt };
}

export async function logoutSession(
  rawToken: string | undefined,
  actorId?: string,
  requestId?: string
): Promise<void> {
  if (!rawToken) return;
  const tokenHash = sha256Hex(rawToken);
  await SessionModel.updateOne({ tokenHash }, { $set: { revokedAt: new Date() } });
  if (actorId) {
    await recordAudit({
      actorId,
      action: 'user.logout',
      entityType: 'user',
      entityId: actorId,
      outcome: 'success',
      requestId
    });
  }
}

export async function getUserProfile(userId: string): Promise<PublicUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new UnauthorizedError('User not found');
  }
  return toUserDTO(user);
}

export async function updateUserProfile(
  userId: string,
  updates: {
    fullName?: string;
    campusIdNumber?: string;
    department?: string;
    phoneNumber?: string;
  }
): Promise<PublicUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  if (updates.fullName !== undefined) user.fullName = updates.fullName;
  if (updates.campusIdNumber !== undefined) user.campusIdNumber = updates.campusIdNumber;
  if (updates.department !== undefined) user.department = updates.department;
  if (updates.phoneNumber !== undefined) user.phoneNumber = updates.phoneNumber;

  await user.save();
  return toUserDTO(user);
}
