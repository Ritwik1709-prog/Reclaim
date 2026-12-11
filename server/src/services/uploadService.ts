import mongoose from 'mongoose';
import { UploadedFileModel, type IUploadedFile } from '../models/UploadedFile.js';
import { storageAdapter, type StoredUploadResult } from './storageService.js';

export async function recordUploadedFile(
  ownerId: string,
  upload: StoredUploadResult
): Promise<IUploadedFile> {
  return UploadedFileModel.create({
    fileId: upload.fileId,
    ownerId: new mongoose.Types.ObjectId(ownerId),
    visibility: upload.visibility,
    driver: upload.driver,
    objectKey: upload.objectKey,
    mimeType: upload.mimeType,
    sizeBytes: upload.sizeBytes
  });
}

export async function findOrphanedUploads(olderThanHours = 24) {
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  return UploadedFileModel.find({
    attachedEntityId: { $exists: false },
    createdAt: { $lt: cutoff }
  })
    .sort({ createdAt: 1 })
    .lean();
}

export async function cleanupOrphanedUploads(olderThanHours = 24): Promise<{
  scanned: number;
  deleted: number;
  failed: number;
}> {
  const orphans = await findOrphanedUploads(olderThanHours);
  let deleted = 0;
  let failed = 0;

  for (const orphan of orphans) {
    try {
      await storageAdapter.deleteImage(orphan.visibility, orphan.fileId);
      await UploadedFileModel.deleteOne({ _id: orphan._id, attachedEntityId: { $exists: false } });
      deleted++;
    } catch {
      failed++;
    }
  }

  return { scanned: orphans.length, deleted, failed };
}
