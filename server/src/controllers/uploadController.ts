import { ClaimModel } from '../models/Claim.js';
import { PrivateEvidenceModel } from '../models/PrivateEvidence.js';
import { assertSafeFileId, storageAdapter } from '../services/storageService.js';
import { recordUploadedFile } from '../services/uploadService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new BadRequestError('An image file is required', 'FILE_REQUIRED');
  }
  const visibility = req.query.visibility === 'private' ? 'private' : 'public';
  const saved = await storageAdapter.saveImage(
    req.file.buffer,
    req.file.mimetype,
    visibility
  );
  try {
    await recordUploadedFile(req.authUser!.id, saved);
  } catch (err) {
    await storageAdapter.deleteImage(visibility, saved.fileId).catch(() => {});
    throw err;
  }
  res.status(201).json({
    success: true,
    data: { file: saved },
    requestId: req.requestId
  });
});

export const getPublicImage = asyncHandler(async (req, res) => {
  const fileId = String(req.params.fileId);
  assertSafeFileId(fileId);

  const { buffer, mimeType } = await storageAdapter.readPublicImage(fileId);
  res.setHeader('Content-Type', mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.status(200).send(buffer);
});

export const getPrivateImage = asyncHandler(async (req, res) => {
  const fileId = String(req.params.fileId);
  assertSafeFileId(fileId);
  const userId = req.authUser!.id;
  const isAdmin = req.authUser!.role === 'admin';

  if (!isAdmin) {
    const [evidenceOwner, claimParticipant] = await Promise.all([
      PrivateEvidenceModel.findOne({
        'privateImage.fileId': fileId,
        ownerId: userId
      }).lean(),
      ClaimModel.findOne({
        'privateAttachment.fileId': fileId,
        $or: [{ claimantId: userId }, { finderId: userId }]
      }).lean()
    ]);

    if (!evidenceOwner && !claimParticipant) {
      throw new ForbiddenError('You are not authorized to access this private evidence image');
    }
  }

  try {
    const { buffer, mimeType } = await storageAdapter.readPrivateImage(fileId);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).send(buffer);
  } catch {
    throw new NotFoundError('Private image file not found');
  }
});
