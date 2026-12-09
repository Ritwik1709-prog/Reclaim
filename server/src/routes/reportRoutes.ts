import { Router } from 'express';
import * as reportController from '../controllers/reportController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { flagReportSchema } from '../validators/adminValidators.js';
import {
  createReportSchema,
  listReportsQuerySchema,
  updateReportSchema
} from '../validators/reportValidators.js';

export const reportRouter = Router();

reportRouter.get('/', validateQuery(listReportsQuerySchema), reportController.listPublic);
reportRouter.get('/mine', requireAuth, reportController.listMine);
reportRouter.post('/', requireAuth, validateBody(createReportSchema), reportController.create);
reportRouter.get('/:id', optionalAuth, reportController.detail);
reportRouter.patch('/:id', requireAuth, validateBody(updateReportSchema), reportController.update);
reportRouter.delete('/:id', requireAuth, reportController.archive);
reportRouter.post('/:id/flag', requireAuth, validateBody(flagReportSchema), reportController.flag);
