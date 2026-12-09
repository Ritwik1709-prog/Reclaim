import { Router } from 'express';
import * as recoveryController from '../controllers/recoveryController.js';
import { requireAuth } from '../middleware/auth.js';
import { sensitiveActionRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { confirmRecoverySchema } from '../validators/claimValidators.js';

export const recoveryRouter = Router();

recoveryRouter.use(requireAuth);
recoveryRouter.get('/', recoveryController.listRecoveries);
recoveryRouter.get('/:id', recoveryController.detail);
recoveryRouter.post(
  '/:id/confirm',
  sensitiveActionRateLimiter,
  validateBody(confirmRecoverySchema),
  recoveryController.confirm
);
