import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';

export type ImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface StoredUploadResult {
  fileId: string;
  visibility: 'public' | 'private';
  url?: string;
  mimeType: ImageMimeType;
  sizeBytes: number;
}

const MIME_TO_EXT: Record<ImageMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

export function detectImageSignature(buffer: Buffer): ImageMimeType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export interface StorageAdapter {
  saveImage(
    buffer: Buffer,
    declaredMime: string,
    visibility: 'public' | 'private'
  ): Promise<StoredUploadResult>;
  readPrivateImage(fileId: string): Promise<{ buffer: Buffer; mimeType: string }>;
}

class LocalDiskStorageAdapter implements StorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
  }

  private assertSafeFileId(fileId: string): void {
    if (!/^[a-f0-9-]{16,64}\.(jpg|png|webp)$/.test(fileId)) {
      throw new BadRequestError('Invalid file identifier', 'INVALID_FILE_ID');
    }
  }

  async saveImage(
    buffer: Buffer,
    declaredMime: string,
    visibility: 'public' | 'private'
  ): Promise<StoredUploadResult> {
    if (buffer.length === 0 || buffer.length > env.UPLOAD_MAX_BYTES) {
      throw new BadRequestError(
        `File size must be between 1 byte and ${env.UPLOAD_MAX_BYTES} bytes`,
        'INVALID_FILE_SIZE'
      );
    }

    const detectedMime = detectImageSignature(buffer);
    if (!detectedMime || detectedMime !== declaredMime) {
      throw new BadRequestError(
        'Unsupported or invalid image file signature. Only JPEG, PNG, and WebP images are allowed.',
        'UNSUPPORTED_FILE_TYPE'
      );
    }

    const ext = MIME_TO_EXT[detectedMime];
    const fileId = `${crypto.randomUUID()}.${ext}`;
    const targetDir = path.join(this.baseDir, visibility);
    await fs.mkdir(targetDir, { recursive: true });
    const fullPath = path.join(targetDir, fileId);
    await fs.writeFile(fullPath, buffer);

    return {
      fileId,
      visibility,
      ...(visibility === 'public' ? { url: `/uploads/public/${fileId}` } : {}),
      mimeType: detectedMime,
      sizeBytes: buffer.length
    };
  }

  async readPrivateImage(fileId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    this.assertSafeFileId(fileId);
    const fullPath = path.join(this.baseDir, 'private', fileId);
    const buffer = await fs.readFile(fullPath);
    const mimeType = detectImageSignature(buffer) ?? 'application/octet-stream';
    return { buffer, mimeType };
  }
}

export const storageAdapter: StorageAdapter = new LocalDiskStorageAdapter(env.UPLOAD_DIR);
