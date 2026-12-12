import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { SessionModel } from '../models/Session.js';
import { UserModel } from '../models/User.js';
import type { UserRole } from '../types/domain.js';
import { sha256Hex } from '../utils/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

async function resolveSession(req: Request): Promise<void> {
  const token = req.cookies?.[env.COOKIE_NAME];
  if (!token || typeof token !== 'string') return;

  const tokenHash = sha256Hex(token);
  const session = await SessionModel.findOne({
    tokenHash,
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() }
  }).lean();

  if (!session) return;

  const user = await UserModel.findById(session.userId)
    .select('_id email guardId fullName role affiliation status')
    .lean();

  if (!user || user.status !== 'active') return;

  req.sessionId = session._id.toString();
  req.authUser = {
    id: user._id.toString(),
    email: user.email,
    guardId: user.guardId,
    fullName: user.fullName,
    role: user.role,
    affiliation: user.affiliation,
    status: user.status
  };
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await resolveSession(req);
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await resolveSession(req);
    if (!req.authUser) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      next(new ForbiddenError('Insufficient privileges for this operation'));
      return;
    }
    next();
  };
}
