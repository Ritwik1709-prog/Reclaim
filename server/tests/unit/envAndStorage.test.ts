import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand
} from '@aws-sdk/client-s3';
import nodemailer from 'nodemailer';
import { describe, expect, it, vi } from 'vitest';
import { env, loadEnv } from '../../src/config/env.js';
import {
  contactNotificationService,
  isEmailDeliveryConfigured
} from '../../src/services/contactNotificationService.js';
import {
  S3StorageAdapter,
  createStorageAdapter
} from '../../src/services/storageService.js';

const PROD_BASE = {
  NODE_ENV: 'production',
  SESSION_SECRET: 'prod-session-secret-that-is-over-32-chars-long',
  VERIFICATION_HMAC_SECRET: 'prod-verification-hmac-secret-over-32-chars',
  EVIDENCE_ENCRYPTION_KEY: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
  CLIENT_ORIGIN: 'https://reclaim.campus.edu',
  COOKIE_SECURE: undefined,
  COOKIE_SAME_SITE: undefined,
  STORAGE_DRIVER: undefined,
  ALLOW_LOCAL_STORAGE_IN_PROD: undefined
};

const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

describe('Production Deployment Env & S3 Storage Contract', () => {
  it('enforces COOKIE_SECURE=true in production when omitted and rejects insecure overrides', () => {
    const prod = loadEnv({
      ...PROD_BASE,
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'reclaim-prod-uploads',
      S3_REGION: 'auto',
      S3_ACCESS_KEY_ID: 'key-id',
      S3_SECRET_ACCESS_KEY: 'secret-key'
    });

    expect(prod.COOKIE_SECURE).toBe(true);
    expect(prod.COOKIE_SAME_SITE).toBe('none');

    expect(() =>
      loadEnv({
        ...PROD_BASE,
        COOKIE_SECURE: 'false',
        STORAGE_DRIVER: 's3',
        S3_BUCKET: 'reclaim-prod-uploads',
        S3_REGION: 'auto',
        S3_ACCESS_KEY_ID: 'key-id',
        S3_SECRET_ACCESS_KEY: 'secret-key'
      })
    ).toThrow(/COOKIE_SECURE=true/);
  });

  it('requires STORAGE_DRIVER=s3 with S3 credentials in production without local fallback', () => {
    expect(() =>
      loadEnv({
        ...PROD_BASE,
        STORAGE_DRIVER: 'local'
      })
    ).toThrow(/STORAGE_DRIVER=s3/);

    expect(() =>
      loadEnv({
        ...PROD_BASE,
        STORAGE_DRIVER: 's3',
        S3_BUCKET: undefined,
        S3_ACCESS_KEY_ID: undefined,
        S3_SECRET_ACCESS_KEY: undefined
      })
    ).toThrow(/S3_BUCKET/);
  });

  it('selects S3StorageAdapter for STORAGE_DRIVER=s3 and isolates private vs public objects', async () => {
    const store = new Map<string, { body: Buffer; contentType?: string; cacheControl?: string }>();
    const send = vi.fn(async (cmd: unknown) => {
      if (cmd instanceof PutObjectCommand) {
        store.set(cmd.input.Key!, {
          body: Buffer.from(cmd.input.Body as Buffer),
          contentType: cmd.input.ContentType,
          cacheControl: cmd.input.CacheControl
        });
        return {};
      }
      if (cmd instanceof GetObjectCommand) {
        const entry = store.get(cmd.input.Key!);
        if (!entry) throw new Error('NoSuchKey');
        return {
          ContentType: entry.contentType,
          Body: { transformToByteArray: async () => new Uint8Array(entry.body) }
        };
      }
      if (cmd instanceof DeleteObjectCommand) {
        store.delete(cmd.input.Key!);
        return {};
      }
      throw new Error('Unexpected S3 command');
    });

    const config = loadEnv({
      ...PROD_BASE,
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'reclaim-bucket',
      S3_REGION: 'auto',
      S3_ENDPOINT: 'https://example.r2.cloudflarestorage.com',
      S3_ACCESS_KEY_ID: 'key-id',
      S3_SECRET_ACCESS_KEY: 'secret-key'
    });

    const adapter = createStorageAdapter(config, { send });
    expect(adapter).toBeInstanceOf(S3StorageAdapter);
    expect(adapter.driver).toBe('s3');

    const priv = await adapter.saveImage(VALID_PNG, 'image/png', 'private');
    expect(priv.url).toBeUndefined();
    expect(store.get(priv.objectKey)?.cacheControl).toBe('private, no-store');

    const pub = await adapter.saveImage(VALID_PNG, 'image/png', 'public');
    expect(pub.url).toBe(`/api/v1/uploads/public/${pub.fileId}`);
    expect(store.get(pub.objectKey)?.cacheControl).toBe('public, max-age=31536000, immutable');

    const fetched = await adapter.readPrivateImage(priv.fileId);
    expect(fetched.mimeType).toBe('image/png');
    expect(fetched.buffer.equals(VALID_PNG)).toBe(true);

    await adapter.deleteImage('private', priv.fileId);
    await expect(adapter.readPrivateImage(priv.fileId)).rejects.toThrow();
  });

  it('boots cleanly with only BREVO_API_KEY and BREVO_SENDER_EMAIL and sends via Brevo fetch before Nodemailer fallback', async () => {
    const brevoEnv = loadEnv({
      ...PROD_BASE,
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'reclaim-prod-uploads',
      S3_REGION: 'auto',
      S3_ACCESS_KEY_ID: 'key-id',
      S3_SECRET_ACCESS_KEY: 'secret-key',
      BREVO_API_KEY: 'xkeysib-test-key',
      BREVO_SENDER_EMAIL: 'noreply@reclaim.edu',
      SMTP_USER: undefined,
      SMTP_PASS: undefined
    });
    expect(brevoEnv.BREVO_API_KEY).toBe('xkeysib-test-key');
    expect(brevoEnv.BREVO_SENDER_EMAIL).toBe('noreply@reclaim.edu');

    const prevBrevoKey = env.BREVO_API_KEY;
    const prevBrevoSender = env.BREVO_SENDER_EMAIL;
    const prevSmtpUser = env.SMTP_USER;
    const prevSmtpPass = env.SMTP_PASS;

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ messageId: '<msg-1>' }), { status: 201 }));
    const sendMailSpy = vi.fn().mockResolvedValue({});
    const transportSpy = vi
      .spyOn(nodemailer, 'createTransport')
      .mockReturnValue({ sendMail: sendMailSpy } as unknown as ReturnType<
        typeof nodemailer.createTransport
      >);

    try {
      // 1. Brevo API key + sender email present (without SMTP) -> uses fetch and skips Nodemailer
      env.BREVO_API_KEY = 'xkeysib-test-key';
      env.BREVO_SENDER_EMAIL = 'noreply@reclaim.edu';
      env.SMTP_USER = undefined;
      env.SMTP_PASS = undefined;
      expect(isEmailDeliveryConfigured()).toBe(true);

      const sentBrevo = await contactNotificationService.sendRegistrationOtpEmail({
        to: 'student@atria.edu',
        fullName: 'Alice',
        otp: '123456',
        expiresMinutes: 10
      });
      expect(sentBrevo).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.brevo.com/v3/smtp/email',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'api-key': 'xkeysib-test-key'
          })
        })
      );
      expect(transportSpy).not.toHaveBeenCalled();

      // 2. Brevo API key without sender email throws explicit error
      env.BREVO_SENDER_EMAIL = undefined;
      await expect(
        contactNotificationService.sendRegistrationOtpEmail({
          to: 'student@atria.edu',
          otp: '123456',
          expiresMinutes: 10
        })
      ).rejects.toThrow(/BREVO_SENDER_EMAIL is required/);

      // 3. Fallback to Nodemailer when BREVO_API_KEY is unset
      env.BREVO_API_KEY = undefined;
      env.SMTP_USER = 'smtp@reclaim.edu';
      env.SMTP_PASS = 'app-pass';
      expect(isEmailDeliveryConfigured()).toBe(true);

      const sentSmtp = await contactNotificationService.sendRegistrationOtpEmail({
        to: 'student@atria.edu',
        otp: '654321',
        expiresMinutes: 10
      });
      expect(sentSmtp).toBe(true);
      expect(transportSpy).toHaveBeenCalledTimes(1);
      expect(sendMailSpy).toHaveBeenCalledTimes(1);
    } finally {
      env.BREVO_API_KEY = prevBrevoKey;
      env.BREVO_SENDER_EMAIL = prevBrevoSender;
      env.SMTP_USER = prevSmtpUser;
      env.SMTP_PASS = prevSmtpPass;
      fetchSpy.mockRestore();
      transportSpy.mockRestore();
    }
  });
});
