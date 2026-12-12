import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const optionalBooleanString = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));

const emptyStringToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  HOST: z.string().default('127.0.0.1'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/reclaim_dev'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  SESSION_SECRET: z
    .string()
    .min(32)
    .default('dev-session-secret-change-in-production-32chars'),
  VERIFICATION_HMAC_SECRET: z
    .string()
    .min(32)
    .default('dev-verification-hmac-secret-change-prod-32c'),
  EVIDENCE_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'EVIDENCE_ENCRYPTION_KEY must be a 64-char hex string (32 bytes)')
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  COOKIE_NAME: z.string().min(1).default('reclaim_sid'),
  COOKIE_SECURE: optionalBooleanString,
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  ALLOW_LOCAL_STORAGE_IN_PROD: optionalBooleanString,
  UPLOAD_MAX_BYTES: z.coerce.number().int().min(1024).max(10485760).default(5242880),
  UPLOAD_DIR: z.string().default('./uploads'),
  S3_BUCKET: z.string().trim().optional(),
  S3_REGION: z.string().trim().default('auto'),
  S3_ENDPOINT: z.string().trim().optional(),
  S3_ACCESS_KEY_ID: z.string().trim().optional(),
  S3_SECRET_ACCESS_KEY: z.string().trim().optional(),
  S3_PUBLIC_BASE_URL: z.string().trim().optional(),
  S3_FORCE_PATH_STYLE: optionalBooleanString,
  BREVO_API_KEY: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).optional()),
  BREVO_SENDER_EMAIL: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().email().optional()
  ),
  SMTP_HOST: z.string().trim().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().trim().optional(),
  SMTP_FROM: z.string().trim().optional(),
  WHATSAPP_TOKEN: z.string().trim().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().trim().optional(),
  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(8).optional()
});

export type EnvConfig = ReturnType<typeof loadEnv>;

export function loadEnv(overrides?: Partial<Record<string, string | undefined>>) {
  const raw: Record<string, string | undefined> = { ...process.env };
  if (overrides) {
    for (const [k, v] of Object.entries(overrides)) {
      if (v === undefined) {
        delete raw[k];
      } else {
        raw[k] = v;
      }
    }
  }

  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  const cookieSecure = data.COOKIE_SECURE ?? (data.NODE_ENV === 'production');
  const cookieSameSite = data.COOKIE_SAME_SITE ?? (data.NODE_ENV === 'production' ? 'none' : 'lax');

  if (data.NODE_ENV === 'production') {
    if (
      data.SESSION_SECRET.startsWith('dev-') ||
      data.VERIFICATION_HMAC_SECRET.startsWith('dev-') ||
      data.EVIDENCE_ENCRYPTION_KEY ===
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    ) {
      throw new Error('Production environment cannot use default development cryptographic secrets.');
    }

    if (data.COOKIE_SECURE === false || !cookieSecure) {
      throw new Error('Production environment requires COOKIE_SECURE=true for HTTPS sessions.');
    }

    if (data.STORAGE_DRIVER !== 's3' && data.ALLOW_LOCAL_STORAGE_IN_PROD !== true) {
      throw new Error(
        'Production environment requires persistent object storage (STORAGE_DRIVER=s3). Refusing to fall back to ephemeral local disk.'
      );
    }
  }

  if (cookieSameSite === 'none' && !cookieSecure) {
    throw new Error('COOKIE_SAME_SITE=none requires COOKIE_SECURE=true.');
  }

  if (data.STORAGE_DRIVER === 's3') {
    const missing: string[] = [];
    if (!data.S3_BUCKET) missing.push('S3_BUCKET');
    if (!data.S3_REGION) missing.push('S3_REGION');
    if (!data.S3_ACCESS_KEY_ID) missing.push('S3_ACCESS_KEY_ID');
    if (!data.S3_SECRET_ACCESS_KEY) missing.push('S3_SECRET_ACCESS_KEY');
    if (missing.length > 0) {
      throw new Error(
        `STORAGE_DRIVER=s3 is missing required configuration: ${missing.join(', ')}`
      );
    }
  }

  const allowedOrigins = data.CLIENT_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowedOrigins.length === 0) {
    throw new Error('CLIENT_ORIGIN must contain at least one permitted origin.');
  }

  return {
    ...data,
    COOKIE_SECURE: cookieSecure,
    COOKIE_SAME_SITE: cookieSameSite,
    S3_FORCE_PATH_STYLE: data.S3_FORCE_PATH_STYLE ?? false,
    ALLOW_LOCAL_STORAGE_IN_PROD: data.ALLOW_LOCAL_STORAGE_IN_PROD ?? false,
    ALLOWED_ORIGINS: allowedOrigins
  };
}

export const env = loadEnv();
