import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3';
import { env, type EnvConfig } from '../config/env.js';
import { AppError, BadRequestError, NotFoundError } from '../utils/errors.js';

export type ImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
export type UploadVisibility = 'public' | 'private';

export interface StoredUploadResult {
  fileId: string;
  visibility: UploadVisibility;
  driver: 'local' | 's3';
  objectKey: string;
  url?: string;
  mimeType: ImageMimeType;
  sizeBytes: number;
}

export interface StorageReadResult {
  buffer: Buffer;
  mimeType: string;
}

const MIME_TO_EXT: Record<ImageMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

export function assertSafeFileId(fileId: string): void {
  if (!/^[a-f0-9-]{16,64}\.(jpg|png|webp)$/.test(fileId)) {
    throw new BadRequestError('Invalid file identifier', 'INVALID_FILE_ID');
  }
}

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
  readonly driver: 'local' | 's3';
  saveImage(
    buffer: Buffer,
    declaredMime: string,
    visibility: UploadVisibility
  ): Promise<StoredUploadResult>;
  readPublicImage(fileId: string): Promise<StorageReadResult>;
  readPrivateImage(fileId: string): Promise<StorageReadResult>;
  deleteImage(visibility: UploadVisibility, fileId: string): Promise<void>;
}

export type S3ClientLike = Pick<S3Client, 'send'>;

export interface S3AdapterConfig {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl?: string;
  forcePathStyle?: boolean;
  maxBytes?: number;
}

class LocalDiskStorageAdapter implements StorageAdapter {
  public readonly driver = 'local' as const;
  private readonly baseDir: string;
  private readonly maxBytes: number;

  constructor(baseDir: string, maxBytes = env.UPLOAD_MAX_BYTES) {
    this.baseDir = path.resolve(baseDir);
    this.maxBytes = maxBytes;
  }

  private resolveSafePath(visibility: UploadVisibility, fileId: string): string {
    assertSafeFileId(fileId);
    const dir = path.resolve(this.baseDir, visibility);
    const fullPath = path.resolve(dir, fileId);
    if (!fullPath.startsWith(`${dir}${path.sep}`)) {
      throw new BadRequestError('Unsafe file path rejected', 'INVALID_FILE_PATH');
    }
    return fullPath;
  }

  async saveImage(
    buffer: Buffer,
    declaredMime: string,
    visibility: UploadVisibility
  ): Promise<StoredUploadResult> {
    if (buffer.length === 0 || buffer.length > this.maxBytes) {
      throw new BadRequestError(
        `File size must be between 1 byte and ${this.maxBytes} bytes`,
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
    const objectKey = `${visibility}/${fileId}`;
    const targetDir = path.join(this.baseDir, visibility);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(this.resolveSafePath(visibility, fileId), buffer);

    return {
      fileId,
      visibility,
      driver: 'local',
      objectKey,
      ...(visibility === 'public' ? { url: `/uploads/public/${fileId}` } : {}),
      mimeType: detectedMime,
      sizeBytes: buffer.length
    };
  }

  async readPublicImage(fileId: string): Promise<StorageReadResult> {
    try {
      const buffer = await fs.readFile(this.resolveSafePath('public', fileId));
      const mimeType = detectImageSignature(buffer) ?? 'application/octet-stream';
      return { buffer, mimeType };
    } catch {
      throw new NotFoundError('Public image file not found');
    }
  }

  async readPrivateImage(fileId: string): Promise<StorageReadResult> {
    try {
      const buffer = await fs.readFile(this.resolveSafePath('private', fileId));
      const mimeType = detectImageSignature(buffer) ?? 'application/octet-stream';
      return { buffer, mimeType };
    } catch {
      throw new NotFoundError('Private image file not found');
    }
  }

  async deleteImage(visibility: UploadVisibility, fileId: string): Promise<void> {
    await fs.rm(this.resolveSafePath(visibility, fileId), { force: true });
  }
}

export class S3StorageAdapter implements StorageAdapter {
  public readonly driver = 's3' as const;
  private readonly client: S3ClientLike;
  private readonly bucket: string;
  private readonly publicBaseUrl?: string;
  private readonly maxBytes: number;

  constructor(config: S3AdapterConfig, clientOverride?: S3ClientLike) {
    if (!config.bucket || !config.region || !config.accessKeyId || !config.secretAccessKey) {
      throw new Error(
        'S3StorageAdapter requires bucket, region, accessKeyId, and secretAccessKey.'
      );
    }

    this.bucket = config.bucket;
    this.publicBaseUrl = config.publicBaseUrl?.replace(/\/$/, '') || undefined;
    this.maxBytes = config.maxBytes ?? env.UPLOAD_MAX_BYTES;
    this.client =
      clientOverride ??
      new S3Client({
        region: config.region,
        ...(config.endpoint ? { endpoint: config.endpoint } : {}),
        forcePathStyle: Boolean(config.forcePathStyle),
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey
        }
      });
  }

  async saveImage(
    buffer: Buffer,
    declaredMime: string,
    visibility: UploadVisibility
  ): Promise<StoredUploadResult> {
    if (buffer.length === 0 || buffer.length > this.maxBytes) {
      throw new BadRequestError(
        `File size must be between 1 byte and ${this.maxBytes} bytes`,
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
    const objectKey = `${visibility}/${fileId}`;

    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
          Body: buffer,
          ContentType: detectedMime,
          ContentLength: buffer.length,
          CacheControl:
            visibility === 'public' ? 'public, max-age=31536000, immutable' : 'private, no-store'
        })
      );
    } catch {
      throw new AppError(
        'Failed to upload image to persistent object storage',
        502,
        'STORAGE_UPLOAD_FAILED'
      );
    }

    const url =
      visibility === 'public'
        ? this.publicBaseUrl
          ? `${this.publicBaseUrl}/${objectKey}`
          : `/api/v1/uploads/public/${fileId}`
        : undefined;

    return {
      fileId,
      visibility,
      driver: 's3',
      objectKey,
      ...(url ? { url } : {}),
      mimeType: detectedMime,
      sizeBytes: buffer.length
    };
  }

  private async readObject(visibility: UploadVisibility, fileId: string): Promise<StorageReadResult> {
    assertSafeFileId(fileId);
    const key = `${visibility}/${fileId}`;
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key
        })
      );
      if (!response.Body) {
        throw new NotFoundError('Image object has empty body');
      }
      const bytes = await response.Body.transformToByteArray();
      const buffer = Buffer.from(bytes);
      const mimeType =
        detectImageSignature(buffer) ?? response.ContentType ?? 'application/octet-stream';
      return { buffer, mimeType };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new NotFoundError('Image object not found in storage');
    }
  }

  async readPublicImage(fileId: string): Promise<StorageReadResult> {
    return this.readObject('public', fileId);
  }

  async readPrivateImage(fileId: string): Promise<StorageReadResult> {
    return this.readObject('private', fileId);
  }

  async deleteImage(visibility: UploadVisibility, fileId: string): Promise<void> {
    assertSafeFileId(fileId);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: `${visibility}/${fileId}`
      })
    );
  }
}

export function createStorageAdapter(
  config: EnvConfig,
  s3ClientOverride?: S3ClientLike
): StorageAdapter {
  if (config.STORAGE_DRIVER === 's3') {
    return new S3StorageAdapter(
      {
        bucket: config.S3_BUCKET ?? '',
        region: config.S3_REGION ?? 'auto',
        endpoint: config.S3_ENDPOINT,
        accessKeyId: config.S3_ACCESS_KEY_ID ?? '',
        secretAccessKey: config.S3_SECRET_ACCESS_KEY ?? '',
        publicBaseUrl: config.S3_PUBLIC_BASE_URL,
        forcePathStyle: config.S3_FORCE_PATH_STYLE,
        maxBytes: config.UPLOAD_MAX_BYTES
      },
      s3ClientOverride
    );
  }

  if (config.NODE_ENV === 'production' && !config.ALLOW_LOCAL_STORAGE_IN_PROD) {
    throw new Error(
      'Production environment requires STORAGE_DRIVER=s3; local disk fallback is disabled.'
    );
  }

  return new LocalDiskStorageAdapter(config.UPLOAD_DIR, config.UPLOAD_MAX_BYTES);
}

export const storageAdapter: StorageAdapter = createStorageAdapter(env);
