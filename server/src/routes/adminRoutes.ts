import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  adminResolveDisputeSchema,
  moderateReportSchema,
  suspendUserSchema
} from '../validators/adminValidators.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));
adminRouter.get('/overview', adminController.overview);
adminRouter.get('/reports/flagged', adminController.flaggedReports);
adminRouter.post('/reports/:id/moderate', validateBody(moderateReportSchema), adminController.moderate);
adminRouter.get('/disputes', adminController.disputes);
adminRouter.post(
  '/disputes/:id/resolve',
  validateBody(adminResolveDisputeSchema),
  adminController.resolveDispute
);
adminRouter.get('/users', adminController.users);
adminRouter.patch('/users/:id/status', validateBody(suspendUserSchema), adminController.updateUserStatus);
adminRouter.post('/users/:id/revoke-sessions', adminController.revokeSessions);
adminRouter.get('/integrity', adminController.integrityAudit);
adminRouter.post('/uploads/cleanup-orphans', adminController.cleanupOrphanUploads);
adminRouter.get('/audit-logs', adminController.auditLogs);
