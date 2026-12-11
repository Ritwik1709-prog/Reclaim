import {
  adminRevokeUserSessions,
  getAdminOverview,
  listAuditLogs,
  listDisputedAndFlaggedClaims,
  listFlaggedAndModeratedReports,
  listUsersForAdmin,
  moderateReport,
  resolveDisputedClaim,
  runAdminIntegrityAudit,
  runAdminOrphanCleanup,
  setUserStatus
} from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const overview = asyncHandler(async (req, res) => {
  const result = await getAdminOverview();
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const flaggedReports = asyncHandler(async (req, res) => {
  const items = await listFlaggedAndModeratedReports();
  res.status(200).json({
    success: true,
    data: { items },
    requestId: req.requestId
  });
});

export const moderate = asyncHandler(async (req, res) => {
  const report = await moderateReport(
    String(req.params.id),
    req.authUser!.id,
    req.body,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: { report },
    requestId: req.requestId
  });
});

export const disputes = asyncHandler(async (req, res) => {
  const items = await listDisputedAndFlaggedClaims();
  res.status(200).json({
    success: true,
    data: { items },
    requestId: req.requestId
  });
});

export const resolveDispute = asyncHandler(async (req, res) => {
  const result = await resolveDisputedClaim(
    String(req.params.id),
    req.authUser!.id,
    req.body,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const users = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 25);
  const result = await listUsersForAdmin(page, limit);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const result = await setUserStatus(
    String(req.params.id),
    req.authUser!.id,
    req.body,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const revokeSessions = asyncHandler(async (req, res) => {
  const result = await adminRevokeUserSessions(
    String(req.params.id),
    req.authUser!.id,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const integrityAudit = asyncHandler(async (req, res) => {
  const report = await runAdminIntegrityAudit();
  res.status(200).json({
    success: true,
    data: report,
    requestId: req.requestId
  });
});

export const cleanupOrphanUploads = asyncHandler(async (req, res) => {
  const result = await runAdminOrphanCleanup(req.authUser!.id, req.requestId);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const auditLogs = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 30);
  const result = await listAuditLogs(page, limit);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});
