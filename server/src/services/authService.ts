import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { PasswordResetOtpModel } from '../models/PasswordResetOtp.js';
import { RegistrationOtpModel } from '../models/RegistrationOtp.js';
import { SessionModel } from '../models/Session.js';
import { UserModel, type IUser } from '../models/User.js';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  timingSafeHexEqual,
  verifyPassword
} from '../utils/crypto.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  TooManyRequestsError,
  UnauthorizedError
} from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import {
  contactNotificationService,
  isEmailDeliveryConfigured
} from './contactNotificationService.js';

export interface PublicUserDTO {
  id: string;
  fullName: string;
  email?: string;
  guardId?: string;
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
    guardId: user.guardId,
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

function assertEmailConfigured(purposeMessage: string): void {
  if (!isEmailDeliveryConfigured() && env.NODE_ENV !== 'test') {
    throw new AppError(
      `${purposeMessage} is not configured on the server (missing BREVO_API_KEY or SMTP_USER / SMTP_PASS).`,
      503,
      'EMAIL_SERVICE_NOT_CONFIGURED'
    );
  }
}

function hmacScopedOtp(scope: 'pwd-reset' | 'reg-otp', email: string, otp: string): string {
  return crypto
    .createHmac('sha256', env.VERIFICATION_HMAC_SECRET)
    .update(`${scope}:${email.trim().toLowerCase()}:${otp.trim()}`, 'utf8')
    .digest('hex');
}

export async function sendRegistrationOtp(
  input: { email: string; fullName?: string },
  meta: { ipAddress?: string; requestId?: string }
): Promise<{ message: string; expiresInMinutes: number }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const expiresInMinutes = 10;

  assertEmailConfigured('Registration email verification');

  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_IN_USE');
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

  await RegistrationOtpModel.deleteMany({
    email: normalizedEmail,
    usedAt: { $exists: false }
  });

  const otpDoc = await RegistrationOtpModel.create({
    email: normalizedEmail,
    otpHmac: hmacScopedOtp('reg-otp', normalizedEmail, otp),
    attempts: 0,
    expiresAt
  });

  const sent = await contactNotificationService.sendRegistrationOtpEmail({
    to: normalizedEmail,
    fullName: input.fullName,
    otp,
    expiresMinutes: expiresInMinutes
  });

  if (!sent) {
    await RegistrationOtpModel.deleteOne({ _id: otpDoc._id });
    throw new AppError(
      'Registration email verification is not configured on the server (missing BREVO_API_KEY or SMTP_USER / SMTP_PASS).',
      503,
      'EMAIL_SERVICE_NOT_CONFIGURED'
    );
  }

  await recordAudit({
    action: 'user.register_otp_sent',
    entityType: 'user',
    outcome: 'success',
    metadata: { emailDomain: normalizedEmail.split('@')[1] },
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return {
    expiresInMinutes,
    message: `A 6-digit verification OTP has been sent to ${normalizedEmail}.`
  };
}

export async function verifyRegistrationOtp(
  input: { email: string; otp: string },
  meta: { ipAddress?: string; requestId?: string }
): Promise<{ emailVerificationToken: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const otpDoc = await RegistrationOtpModel.findOne({
    email: normalizedEmail,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new BadRequestError('Invalid or expired verification OTP.', 'INVALID_REGISTER_OTP');
  }

  if (otpDoc.attempts >= 5) {
    throw new TooManyRequestsError(
      'Too many failed OTP attempts. Please request a new verification OTP.',
      'OTP_ATTEMPTS_EXCEEDED'
    );
  }

  const submittedHmac = hmacScopedOtp('reg-otp', normalizedEmail, input.otp);
  if (!timingSafeHexEqual(otpDoc.otpHmac, submittedHmac)) {
    await RegistrationOtpModel.updateOne(
      { _id: otpDoc._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } }
    );
    await recordAudit({
      action: 'user.register_otp_failed',
      entityType: 'user',
      outcome: 'failure',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress
    });
    throw new BadRequestError('Invalid or expired verification OTP.', 'INVALID_REGISTER_OTP');
  }

  const emailVerificationToken = generateOpaqueToken(32);
  otpDoc.verificationTokenHash = sha256Hex(emailVerificationToken);
  otpDoc.verifiedAt = new Date();
  otpDoc.expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await otpDoc.save();

  await recordAudit({
    action: 'user.register_otp_verified',
    entityType: 'user',
    outcome: 'success',
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { emailVerificationToken };
}

export async function registerUser(
  input: {
    fullName: string;
    email?: string;
    emailVerificationToken?: string;
    guardId?: string;
    password: string;
    affiliation: 'student' | 'faculty' | 'staff' | 'security';
    campusIdNumber?: string;
    department?: string;
    phoneNumber: string;
  },
  meta: { userAgent?: string; ipAddress?: string; requestId?: string }
) {
  const isSecurity = input.affiliation === 'security';
  let normalizedEmail: string | undefined;
  let normalizedGuardId: string | undefined;

  if (isSecurity) {
    normalizedGuardId = input.guardId?.trim().toUpperCase();
    if (!normalizedGuardId) {
      throw new BadRequestError('Guard ID is required for security guard accounts.', 'GUARD_ID_REQUIRED');
    }
    const existingGuard = await UserModel.findOne({ guardId: normalizedGuardId }).lean();
    if (existingGuard) {
      throw new ConflictError('An account with this Guard ID already exists', 'GUARD_ID_IN_USE');
    }
  } else {
    normalizedEmail = input.email?.trim().toLowerCase();
    if (!normalizedEmail) {
      throw new BadRequestError('Official college email is required.', 'EMAIL_REQUIRED');
    }

    const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_IN_USE');
    }

    const token = input.emailVerificationToken?.trim();
    if (!token) {
      throw new BadRequestError(
        'Please verify your official college email via OTP before creating an account.',
        'EMAIL_NOT_VERIFIED'
      );
    }

    const now = new Date();
    const verifiedOtp = await RegistrationOtpModel.findOneAndUpdate(
      {
        email: normalizedEmail,
        verificationTokenHash: sha256Hex(token),
        verifiedAt: { $exists: true },
        usedAt: { $exists: false },
        expiresAt: { $gt: now }
      },
      { $set: { usedAt: now } },
      { new: true }
    );

    if (!verifiedOtp) {
      throw new BadRequestError(
        'Your email verification OTP is invalid or has expired. Please verify your email again.',
        'EMAIL_NOT_VERIFIED'
      );
    }
  }

  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.create({
    fullName: input.fullName,
    ...(normalizedEmail ? { email: normalizedEmail } : {}),
    ...(normalizedGuardId ? { guardId: normalizedGuardId } : {}),
    passwordHash,
    role: 'user', // Administrative privileges are never granted via public registration
    affiliation: input.affiliation,
    campusIdNumber: isSecurity ? undefined : input.campusIdNumber,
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
    metadata: { affiliation: user.affiliation },
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { user: toUserDTO(user), sessionToken: rawToken, expiresAt };
}

export async function loginUser(
  input: { identifier?: string; email?: string; password: string },
  meta: { userAgent?: string; ipAddress?: string; requestId?: string }
) {
  const rawIdentifier = (input.identifier ?? input.email ?? '').trim();
  const query = rawIdentifier.includes('@')
    ? { email: rawIdentifier.toLowerCase() }
    : { guardId: rawIdentifier.toUpperCase() };

  const user = await UserModel.findOne(query).select('+passwordHash');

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
    throw new UnauthorizedError('Invalid credentials or password', 'INVALID_CREDENTIALS');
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
    throw new UnauthorizedError('Invalid credentials or password', 'INVALID_CREDENTIALS');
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

export async function revokeUserSessions(
  targetUserId: string,
  actorId: string,
  actorRole: string,
  requestId?: string
): Promise<{ revokedCount: number }> {
  const result = await SessionModel.updateMany(
    { userId: targetUserId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );

  await recordAudit({
    actorId,
    actorRole,
    action: 'user.sessions_revoked',
    entityType: 'user',
    entityId: targetUserId,
    outcome: 'success',
    metadata: { revokedCount: result.modifiedCount },
    requestId
  });

  return { revokedCount: result.modifiedCount };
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
  if (updates.campusIdNumber !== undefined && user.affiliation !== 'security') {
    user.campusIdNumber = updates.campusIdNumber;
  }
  if (updates.department !== undefined) user.department = updates.department;
  if (updates.phoneNumber !== undefined) user.phoneNumber = updates.phoneNumber;

  await user.save();
  return toUserDTO(user);
}

export async function requestPasswordResetOtp(
  input: { email: string },
  meta: { ipAddress?: string; requestId?: string }
): Promise<{ message: string; expiresInMinutes: number }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const expiresInMinutes = 10;

  // Fail clearly when email delivery credentials are absent outside automated test mocks
  assertEmailConfigured('Password reset email delivery');

  const user = await UserModel.findOne({ email: normalizedEmail });
  if (!user || user.status === 'suspended') {
    await recordAudit({
      actorId: user?._id.toString(),
      action: 'user.password_reset_requested',
      entityType: 'user',
      outcome: 'blocked',
      metadata: { reason: user ? 'account_suspended' : 'unknown_email' },
      requestId: meta.requestId,
      ipAddress: meta.ipAddress
    });
    return {
      expiresInMinutes,
      message:
        'If an active account exists for this email, a 6-digit OTP has been sent to your mailbox.'
    };
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

  await PasswordResetOtpModel.deleteMany({
    email: normalizedEmail,
    usedAt: { $exists: false }
  });

  const otpDoc = await PasswordResetOtpModel.create({
    userId: user._id,
    email: normalizedEmail,
    otpHmac: hmacScopedOtp('pwd-reset', normalizedEmail, otp),
    attempts: 0,
    expiresAt
  });

  const sent = await contactNotificationService.sendPasswordResetOtpEmail({
    to: normalizedEmail,
    fullName: user.fullName,
    otp,
    expiresMinutes: expiresInMinutes
  });

  if (!sent) {
    await PasswordResetOtpModel.deleteOne({ _id: otpDoc._id });
    throw new AppError(
      'Password reset email delivery is not configured on the server (missing BREVO_API_KEY or SMTP_USER / SMTP_PASS).',
      503,
      'EMAIL_SERVICE_NOT_CONFIGURED'
    );
  }

  await recordAudit({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'user.password_reset_requested',
    entityType: 'user',
    entityId: user._id.toString(),
    outcome: 'success',
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return {
    expiresInMinutes,
    message:
      'If an active account exists for this email, a 6-digit OTP has been sent to your mailbox.'
  };
}

export async function verifyPasswordResetOtp(
  input: { email: string; otp: string },
  meta: { ipAddress?: string; requestId?: string }
): Promise<{ resetToken: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const otpDoc = await PasswordResetOtpModel.findOne({
    email: normalizedEmail,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new BadRequestError('Invalid or expired verification OTP.', 'INVALID_RESET_OTP');
  }

  if (otpDoc.attempts >= 5) {
    throw new TooManyRequestsError(
      'Too many failed OTP attempts. Please request a new OTP.',
      'OTP_ATTEMPTS_EXCEEDED'
    );
  }

  const submittedHmac = hmacScopedOtp('pwd-reset', normalizedEmail, input.otp);
  if (!timingSafeHexEqual(otpDoc.otpHmac, submittedHmac)) {
    await PasswordResetOtpModel.updateOne(
      { _id: otpDoc._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } }
    );
    await recordAudit({
      actorId: otpDoc.userId.toString(),
      action: 'user.password_reset_otp_failed',
      entityType: 'user',
      entityId: otpDoc.userId.toString(),
      outcome: 'failure',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress
    });
    throw new BadRequestError('Invalid or expired verification OTP.', 'INVALID_RESET_OTP');
  }

  const resetToken = generateOpaqueToken(32);
  otpDoc.resetTokenHash = sha256Hex(resetToken);
  otpDoc.verifiedAt = new Date();
  otpDoc.expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await otpDoc.save();

  await recordAudit({
    actorId: otpDoc.userId.toString(),
    action: 'user.password_reset_otp_verified',
    entityType: 'user',
    entityId: otpDoc.userId.toString(),
    outcome: 'success',
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { resetToken };
}

export async function completePasswordReset(
  input: { email: string; resetToken: string; newPassword: string },
  meta: { ipAddress?: string; requestId?: string }
): Promise<{ reset: boolean }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const now = new Date();

  const otpDoc = await PasswordResetOtpModel.findOneAndUpdate(
    {
      email: normalizedEmail,
      resetTokenHash: sha256Hex(input.resetToken),
      verifiedAt: { $exists: true },
      usedAt: { $exists: false },
      expiresAt: { $gt: now }
    },
    { $set: { usedAt: now } },
    { new: true }
  );

  if (!otpDoc) {
    throw new BadRequestError(
      'Password reset session is invalid or has expired. Please request a new OTP.',
      'INVALID_RESET_TOKEN'
    );
  }

  const user = await UserModel.findById(otpDoc.userId).select('+passwordHash');
  if (!user || user.status === 'suspended') {
    throw new ForbiddenError(
      'This account cannot be updated.',
      user?.status === 'suspended' ? 'ACCOUNT_SUSPENDED' : 'FORBIDDEN'
    );
  }

  user.passwordHash = await hashPassword(input.newPassword);
  await user.save();

  await SessionModel.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: now } }
  );

  await recordAudit({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'user.password_reset_completed',
    entityType: 'user',
    entityId: user._id.toString(),
    outcome: 'success',
    requestId: meta.requestId,
    ipAddress: meta.ipAddress
  });

  return { reset: true };
}
