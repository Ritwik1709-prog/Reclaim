import {
  cancelClaim,
  getClaimDetail,
  listIncomingClaims,
  listMyClaims,
  reviewClaim,
  submitClaim
} from '../services/claimService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const claim = await submitClaim(req.authUser!.id, req.body, req.requestId);
  res.status(201).json({
    success: true,
    data: { claim },
    requestId: req.requestId
  });
});

export const mine = asyncHandler(async (req, res) => {
  const items = await listMyClaims(req.authUser!.id);
  res.status(200).json({
    success: true,
    data: { items },
    requestId: req.requestId
  });
});

export const incoming = asyncHandler(async (req, res) => {
  const items = await listIncomingClaims(req.authUser!.id);
  res.status(200).json({
    success: true,
    data: { items },
    requestId: req.requestId
  });
});

export const detail = asyncHandler(async (req, res) => {
  const claim = await getClaimDetail(
    String(req.params.id),
    req.authUser!.id,
    req.authUser!.role
  );
  res.status(200).json({
    success: true,
    data: { claim },
    requestId: req.requestId
  });
});

export const cancel = asyncHandler(async (req, res) => {
  const claim = await cancelClaim(String(req.params.id), req.authUser!.id, req.requestId);
  res.status(200).json({
    success: true,
    data: { claim },
    requestId: req.requestId
  });
});

export const review = asyncHandler(async (req, res) => {
  const result = await reviewClaim(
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
