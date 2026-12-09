import {
  archiveReport,
  createReport,
  flagReportForReview,
  getReportDetail,
  listPublicReports,
  listUserReports,
  updateReport
} from '../services/reportService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const result = await createReport(req.authUser!.id, req.authUser!.role, req.body, req.requestId);
  res.status(201).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const listPublic = asyncHandler(async (req, res) => {
  const result = await listPublicReports(req.query as never);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const listMine = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const result = await listUserReports(req.authUser!.id, page, limit);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const detail = asyncHandler(async (req, res) => {
  const result = await getReportDetail(
    String(req.params.id),
    req.authUser ? { id: req.authUser.id, role: req.authUser.role } : undefined
  );
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const update = asyncHandler(async (req, res) => {
  const result = await updateReport(
    String(req.params.id),
    req.authUser!.id,
    req.authUser!.role,
    req.body,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const archive = asyncHandler(async (req, res) => {
  const report = await archiveReport(
    String(req.params.id),
    req.authUser!.id,
    req.authUser!.role,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: { report },
    requestId: req.requestId
  });
});

export const flag = asyncHandler(async (req, res) => {
  const result = await flagReportForReview(
    String(req.params.id),
    req.authUser!.id,
    req.body.reason,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});
