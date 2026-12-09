import { env } from '../config/env.js';
import {
  getUserProfile,
  loginUser,
  logoutSession,
  registerUser,
  updateUserProfile
} from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function setSessionCookie(
  res: Parameters<ReturnType<typeof asyncHandler>>[1],
  token: string,
  expiresAt: Date
) {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: '/'
  });
}

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body, {
    userAgent: req.header('User-Agent'),
    ipAddress: req.ip,
    requestId: req.requestId
  });
  setSessionCookie(res, result.sessionToken, result.expiresAt);
  res.status(201).json({
    success: true,
    data: { user: result.user },
    requestId: req.requestId
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body, {
    userAgent: req.header('User-Agent'),
    ipAddress: req.ip,
    requestId: req.requestId
  });
  setSessionCookie(res, result.sessionToken, result.expiresAt);
  res.status(200).json({
    success: true,
    data: { user: result.user },
    requestId: req.requestId
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[env.COOKIE_NAME] as string | undefined;
  await logoutSession(rawToken, req.authUser?.id, req.requestId);
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/'
  });
  res.status(200).json({
    success: true,
    data: { loggedOut: true },
    requestId: req.requestId
  });
});

export const me = asyncHandler(async (req, res) => {
  const user = await getUserProfile(req.authUser!.id);
  res.status(200).json({
    success: true,
    data: { user },
    requestId: req.requestId
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.authUser!.id, req.body);
  res.status(200).json({
    success: true,
    data: { user },
    requestId: req.requestId
  });
});
