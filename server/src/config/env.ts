import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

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
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  UPLOAD_MAX_BYTES: z.coerce.number().int().min(1024).max(10485760).default(5242880),
  UPLOAD_DIR: z.string().default('./uploads'),
  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(8).optional()
});

export type EnvConfig = ReturnType<typeof loadEnv>;

export function loadEnv(overrides?: Partial<Record<string, string>>) {
  const raw = { ...process.env, ...overrides };
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  if (data.NODE_ENV === 'production') {
    if (
      data.SESSION_SECRET.startsWith('dev-') ||
      data.VERIFICATION_HMAC_SECRET.startsWith('dev-') ||
      data.EVIDENCE_ENCRYPTION_KEY ===
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    ) {
      throw new Error('Production environment cannot use default development cryptographic secrets.');
    }
  }

  return {
    ...data,
    COOKIE_SECURE: data.COOKIE_SECURE ?? data.NODE_ENV === 'production',
    COOKIE_SAME_SITE: data.COOKIE_SAME_SITE ?? (data.NODE_ENV === 'production' ? 'none' : 'lax'),
    ALLOWED_ORIGINS: data.CLIENT_ORIGIN.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  };
}

export const env = loadEnv();
