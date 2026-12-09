import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated endpoints:
 * - For browser requests carrying an Origin header, enforce that it is in ALLOWED_ORIGINS.
 * - For cookie-authenticated state-changing requests, require either an allowed Origin
 *   or the custom X-Requested-With header (browsers cannot forge custom headers cross-origin without CORS).
 */
export function csrfOriginProtection(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.header('Origin');
  if (origin) {
    if (!env.ALLOWED_ORIGINS.includes(origin)) {
      next(new ForbiddenError('Request origin is not permitted', 'CSRF_ORIGIN_MISMATCH'));
      return;
    }
    next();
    return;
  }

  // When a session cookie is present without an Origin header (e.g., cross-site form POST),
  // require either X-Requested-With or Referer matching allowed origins.
  const hasSessionCookie = Boolean(req.cookies?.[env.COOKIE_NAME]);
  if (hasSessionCookie && process.env.NODE_ENV === 'production') {
    const requestedWith = req.header('X-Requested-With');
    const referer = req.header('Referer');
    const refererAllowed = referer
      ? env.ALLOWED_ORIGINS.some((allowed) => referer.startsWith(allowed))
      : false;
    if (!requestedWith && !refererAllowed) {
      next(new ForbiddenError('Missing CSRF validation header', 'CSRF_HEADER_REQUIRED'));
      return;
    }
  }

  next();
}
