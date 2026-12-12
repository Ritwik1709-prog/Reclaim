import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { AuditLogModel } from '../../src/models/AuditLog.js';
import { UploadedFileModel } from '../../src/models/UploadedFile.js';
import { UserModel } from '../../src/models/User.js';
import { contactNotificationService } from '../../src/services/contactNotificationService.js';
import { hashPassword } from '../../src/utils/crypto.js';
import { startTestMongo, type TestMongoInstance } from './mongoTestHarness.js';

const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

describe('RECLAIM Phase 2 — Admin Integrity Audit & Orphan Upload Cleanup Integration Suite', () => {
  let mongo: TestMongoInstance;
  let app: ReturnType<typeof createApp>;
  let userAgent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    mongo = await startTestMongo('reclaim_phase2_integration');
    await connectDatabase(mongo.uri);

    app = createApp();
    userAgent = request.agent(app);
    adminAgent = request.agent(app);

    let regOtp = '';
    const otpSpy = vi
      .spyOn(contactNotificationService, 'sendRegistrationOtpEmail')
      .mockImplementation(async (input) => {
        regOtp = input.otp;
        return true;
      });
    const sendOtpRes = await request(app).post('/api/v1/auth/register/send-otp').send({
      email: 'standard.phase2@atria.edu',
      fullName: 'Standard Campus User'
    });
    expect(sendOtpRes.status).toBe(200);
    const verifyOtpRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
      email: 'standard.phase2@atria.edu',
      otp: regOtp
    });
    expect(verifyOtpRes.status).toBe(200);
    otpSpy.mockRestore();

    const reg = await userAgent.post('/api/v1/auth/register').send({
      fullName: 'Standard Campus User',
      email: 'standard.phase2@atria.edu',
      emailVerificationToken: verifyOtpRes.body.data.emailVerificationToken,
      password: 'Password!123',
      affiliation: 'student',
      phoneNumber: '+919876543299'
    });
    expect(reg.status).toBe(201);

    await UserModel.create({
      fullName: 'Integrity Admin',
      email: 'admin.phase2@atria.edu',
      passwordHash: await hashPassword('AdminPass!2026'),
      role: 'admin',
      affiliation: 'admin',
      status: 'active'
    });
    const login = await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin.phase2@atria.edu',
      password: 'AdminPass!2026'
    });
    expect(login.status).toBe(200);
  }, 30000);

  afterAll(async () => {
    await disconnectDatabase();
    await mongo.stop();
  });

  it('rejects unauthenticated and non-admin callers on integrity & orphan cleanup endpoints', async () => {
    const anonIntegrity = await request(app).get('/api/v1/admin/integrity');
    expect(anonIntegrity.status).toBe(401);

    const anonCleanup = await request(app).post('/api/v1/admin/uploads/cleanup-orphans');
    expect(anonCleanup.status).toBe(401);

    const userIntegrity = await userAgent.get('/api/v1/admin/integrity');
    expect(userIntegrity.status).toBe(403);

    const userCleanup = await userAgent.post('/api/v1/admin/uploads/cleanup-orphans');
    expect(userCleanup.status).toBe(403);
  });

  it('allows admins to run integrity audits, detect stale orphaned uploads, and purge them with audit logging', async () => {
    const initialAudit = await adminAgent.get('/api/v1/admin/integrity');
    expect(initialAudit.status).toBe(200);
    expect(initialAudit.body.success).toBe(true);
    expect(initialAudit.body.data.healthy).toBe(true);
    expect(typeof initialAudit.body.data.checkedAt).toBe('string');
    expect(Array.isArray(initialAudit.body.data.findings)).toBe(true);
    expect(initialAudit.body.data.findings.length).toBeGreaterThanOrEqual(7);

    // Upload an image without attaching it to any report or claim, then backdate createdAt > 24h
    const uploadRes = await userAgent
      .post('/api/v1/uploads/images?visibility=public')
      .attach('image', VALID_PNG, { filename: 'orphan.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.data.file.fileId as string;

    const staleCreatedAt = new Date(Date.now() - 26 * 60 * 60 * 1000);
    // Use underlying MongoDB collection to bypass Mongoose schema immutability on createdAt
    await UploadedFileModel.collection.updateOne(
      { fileId },
      { $set: { createdAt: staleCreatedAt } }
    );

    const auditWithOrphan = await adminAgent.get('/api/v1/admin/integrity');
    expect(auditWithOrphan.status).toBe(200);
    const orphanFinding = (
      auditWithOrphan.body.data.findings as Array<{
        category: string;
        count: number;
        ids: string[];
      }>
    ).find((f) => f.category === 'orphaned_upload_records');
    expect(orphanFinding).toBeDefined();
    expect(orphanFinding!.count).toBeGreaterThanOrEqual(1);
    expect(orphanFinding!.ids).toContain(fileId);

    // Run orphan cleanup endpoint
    const cleanupRes = await adminAgent.post('/api/v1/admin/uploads/cleanup-orphans');
    expect(cleanupRes.status).toBe(200);
    expect(cleanupRes.body.success).toBe(true);
    expect(cleanupRes.body.data).toEqual({ scanned: 1, deleted: 1, failed: 0 });

    // Confirm UploadedFile record & file on disk are removed and AuditLog entry was recorded
    const remainingRecord = await UploadedFileModel.findOne({ fileId }).lean();
    expect(remainingRecord).toBeNull();

    const diskPath = path.resolve(env.UPLOAD_DIR, 'public', fileId);
    await expect(fs.access(diskPath)).rejects.toThrow();

    const auditEntry = await AuditLogModel.findOne({
      action: 'admin.uploads.cleanup_orphans'
    })
      .sort({ createdAt: -1 })
      .lean();
    expect(auditEntry).toBeTruthy();
    expect(auditEntry?.entityType).toBe('system');
    expect(auditEntry?.metadata).toMatchObject({ scanned: 1, deleted: 1, failed: 0 });
  });
});
