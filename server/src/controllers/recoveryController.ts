import {
  confirmHandover,
  getRecoveryById,
  listRecoveriesForUser
} from '../services/recoveryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listRecoveries = asyncHandler(async (req, res) => {
  const items = await listRecoveriesForUser(req.authUser!.id);
  res.status(200).json({
    success: true,
    data: { items },
    requestId: req.requestId
  });
});

export const detail = asyncHandler(async (req, res) => {
  const recovery = await getRecoveryById(
    String(req.params.id),
    req.authUser!.id,
    req.authUser!.role
  );
  res.status(200).json({
    success: true,
    data: { recovery },
    requestId: req.requestId
  });
});

export const confirm = asyncHandler(async (req, res) => {
  const recovery = await confirmHandover(
    String(req.params.id),
    req.authUser!.id,
    req.authUser!.role,
    req.body.confirmationCode,
    req.requestId
  );
  res.status(200).json({
    success: true,
    data: { recovery },
    requestId: req.requestId
  });
});
