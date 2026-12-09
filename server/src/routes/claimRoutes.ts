import { Router } from 'express';
import * as claimController from '../controllers/claimController.js';
import { requireAuth } from '../middleware/auth.js';
import { sensitiveActionRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { createClaimSchema, reviewClaimSchema } from '../validators/claimValidators.js';

export const claimRouter = Router();

claimRouter.use(requireAuth);
claimRouter.post('/', sensitiveActionRateLimiter, validateBody(createClaimSchema), claimController.create);
claimRouter.get('/mine', claimController.mine);
claimRouter.get('/incoming', claimController.incoming);
claimRouter.get('/:id', claimController.detail);
claimRouter.post('/:id/cancel', claimController.cancel);
claimRouter.post('/:id/review', validateBody(reviewClaimSchema), claimController.review);
