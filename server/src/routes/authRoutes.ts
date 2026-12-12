import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter, sensitiveActionRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sendRegisterOtpSchema,
  updateProfileSchema,
  verifyRegisterOtpSchema,
  verifyResetOtpSchema
} from '../validators/authValidators.js';

export const authRouter = Router();

authRouter.post(
  '/register/send-otp',
  authRateLimiter,
  validateBody(sendRegisterOtpSchema),
  authController.sendRegisterOtp
);
authRouter.post(
  '/register/verify-otp',
  sensitiveActionRateLimiter,
  validateBody(verifyRegisterOtpSchema),
  authController.verifyRegisterOtp
);
authRouter.post('/register', authRateLimiter, validateBody(registerSchema), authController.register);
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  authController.forgotPassword
);
authRouter.post(
  '/verify-reset-otp',
  sensitiveActionRateLimiter,
  validateBody(verifyResetOtpSchema),
  authController.verifyResetOtp
);
authRouter.post(
  '/reset-password',
  sensitiveActionRateLimiter,
  validateBody(resetPasswordSchema),
  authController.resetPassword
);
authRouter.post('/logout', authController.logout);
authRouter.post('/logout-all', requireAuth, authController.logoutAll);
authRouter.get('/me', requireAuth, authController.me);
authRouter.patch('/profile', requireAuth, validateBody(updateProfileSchema), authController.updateProfile);
