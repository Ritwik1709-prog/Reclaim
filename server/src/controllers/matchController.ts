import {
  dismissMatch,
  getMatchByIdForUser,
  listMatchesForUser
} from '../services/matchingService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listMatches = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const result = await listMatchesForUser(req.authUser!.id, page, limit);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});

export const getMatch = asyncHandler(async (req, res) => {
  const match = await getMatchByIdForUser(
    String(req.params.id),
    req.authUser!.id,
    req.authUser!.role
  );
  res.status(200).json({
    success: true,
    data: { match },
    requestId: req.requestId
  });
});

export const dismiss = asyncHandler(async (req, res) => {
  const result = await dismissMatch(String(req.params.id), req.authUser!.id);
  res.status(200).json({
    success: true,
    data: result,
    requestId: req.requestId
  });
});
