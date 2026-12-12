import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { RecoveryRecordModel } from '../../src/models/RecoveryRecord.js';
import { UserModel } from '../../src/models/User.js';
import { contactNotificationService } from '../../src/services/contactNotificationService.js';
import { hashPassword } from '../../src/utils/crypto.js';
import { startTestMongo, type TestMongoInstance } from './mongoTestHarness.js';

describe('RECLAIM API Integration Suite', () => {
  let mongo: TestMongoInstance;
  const app = createApp();

  const agentA = request.agent(app);
  const agentB = request.agent(app);
  const agentC = request.agent(app);
  const adminAgent = request.agent(app);

  let lostReportId = '';
  let foundReportId = '';
  let matchId = '';
  let promptId = '';
  let claimAId = '';
  let recoveryId = '';
  let recoveryCode = '';
  let privateUploadId = '';
  let publicUpload: {
    fileId: string;
    url: string;
    mimeType: string;
    sizeBytes: number;
  };

  beforeAll(async () => {
    mongo = await startTestMongo('reclaim_integration_test');
    await connectDatabase(mongo.uri);
    await mongoose.connection.dropDatabase();

    // Create seeded admin directly in DB (admin cannot self-register publicly)
    await UserModel.create({
      fullName: 'Security Admin',
      email: 'admin@atria.edu',
      passwordHash: await hashPassword('AdminPass!2026'),
      role: 'admin',
      affiliation: 'security',
      status: 'active'
    });
  });

  afterAll(async () => {
    await disconnectDatabase();
    await mongo.stop();
  });

  it('exposes health and readiness endpoints', async () => {
    const h = await request(app).get('/api/v1/health');
    expect(h.status).toBe(200);
    expect(h.body.data.status).toBe('ok');
    expect(h.body.data.database).toBe('connected');
    expect(typeof h.body.data.transactionsSupported).toBe('boolean');

    const r = await request(app).get('/api/v1/ready');
    expect(r.status).toBe(200);
    expect(r.body.data.database).toBe('connected');
    expect(typeof r.body.data.transactionsSupported).toBe('boolean');
  });

  it('registers users with email OTP verification, enforces @atria.edu email, supports Guard ID for security, prevents privilege escalation & duplicate accounts, and handles auth lifecycle', async () => {
    let capturedRegOtp = '';
    const regOtpSpy = vi
      .spyOn(contactNotificationService, 'sendRegistrationOtpEmail')
      .mockImplementation(async (input) => {
        capturedRegOtp = input.otp;
        return true;
      });

    async function verifyCollegeEmail(email: string, fullName: string): Promise<string> {
      const sendRes = await request(app).post('/api/v1/auth/register/send-otp').send({
        email,
        fullName
      });
      expect(sendRes.status).toBe(200);
      expect(capturedRegOtp).toMatch(/^\d{6}$/);

      const verifyRes = await request(app).post('/api/v1/auth/register/verify-otp').send({
        email,
        otp: capturedRegOtp
      });
      expect(verifyRes.status).toBe(200);
      return verifyRes.body.data.emailVerificationToken as string;
    }

    const nonCollegeReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Personal Email User',
      email: 'student@gmail.com',
      emailVerificationToken: 'dummy-token-1234567890',
      password: 'Password123',
      affiliation: 'student',
      phoneNumber: '+919876543210'
    });
    expect(nonCollegeReg.status).toBe(400);
    expect(nonCollegeReg.body.error.code).toBe('VALIDATION_ERROR');

    // Student cannot register without verifying college email via OTP
    const unverifiedStudent = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Unverified Student',
      email: 'unverified@atria.edu',
      password: 'Password123',
      affiliation: 'student',
      phoneNumber: '+919876543210'
    });
    expect(unverifiedStudent.status).toBe(400);

    const nonCollegeLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'student@gmail.com',
      password: 'Password123'
    });
    expect(nonCollegeLogin.status).toBe(400);
    expect(nonCollegeLogin.body.error.code).toBe('VALIDATION_ERROR');

    const tokenA = await verifyCollegeEmail('alice@atria.edu', 'Alice Owner');
    const missingPhone = await request(app).post('/api/v1/auth/register').send({
      fullName: 'No Phone User',
      email: 'nophone@atria.edu',
      emailVerificationToken: tokenA,
      password: 'Password123',
      affiliation: 'student'
    });
    expect(missingPhone.status).toBe(400);
    expect(missingPhone.body.error.code).toBe('VALIDATION_ERROR');

    const regA = await agentA.post('/api/v1/auth/register').send({
      fullName: 'Alice Owner',
      email: 'alice@atria.edu',
      emailVerificationToken: tokenA,
      password: 'Password123',
      affiliation: 'student',
      phoneNumber: '+919876543210'
    });
    expect(regA.status).toBe(201);
    expect(regA.body.data.user.role).toBe('user');
    expect(regA.body.data.user.phoneNumber).toBe('+919876543210');
    expect(regA.body.data.user.passwordHash).toBeUndefined();

    // Duplicate email rejected even at OTP step
    const dupOtp = await request(app).post('/api/v1/auth/register/send-otp').send({
      email: 'alice@atria.edu',
      fullName: 'Alice Clone'
    });
    expect(dupOtp.status).toBe(409);

    // Invalid password rejected with 401
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@atria.edu',
      password: 'WrongPassword1'
    });
    expect(badLogin.status).toBe(401);

    // Register User B & User C via email OTP
    const tokenB = await verifyCollegeEmail('bob@atria.edu', 'Bob Finder');
    const regB = await agentB.post('/api/v1/auth/register').send({
      fullName: 'Bob Finder',
      email: 'bob@atria.edu',
      emailVerificationToken: tokenB,
      password: 'Password123',
      affiliation: 'student',
      phoneNumber: '+919876543211'
    });
    expect(regB.status).toBe(201);

    const tokenC = await verifyCollegeEmail('charlie@atria.edu', 'Charlie Intruder');
    const regC = await agentC.post('/api/v1/auth/register').send({
      fullName: 'Charlie Intruder',
      email: 'charlie@atria.edu',
      emailVerificationToken: tokenC,
      password: 'Password123',
      affiliation: 'student',
      phoneNumber: '+919876543212'
    });
    expect(regC.status).toBe(201);

    // Security guard registers with Guard ID instead of official college email
    const guardReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ramesh Security',
      guardId: 'grd-404',
      password: 'Password123',
      affiliation: 'security',
      phoneNumber: '+919876543215'
    });
    expect(guardReg.status).toBe(201);
    expect(guardReg.body.data.user.guardId).toBe('GRD-404');
    expect(guardReg.body.data.user.email).toBeUndefined();

    // Duplicate Guard ID rejected
    const dupGuard = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Another Guard',
      guardId: 'GRD-404',
      password: 'Password123',
      affiliation: 'security',
      phoneNumber: '+919876543216'
    });
    expect(dupGuard.status).toBe(409);

    // Security guard logs in using Guard ID
    const guardLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'grd-404',
      password: 'Password123'
    });
    expect(guardLogin.status).toBe(200);
    expect(guardLogin.body.data.user.guardId).toBe('GRD-404');

    // Logout and verify /auth/me fails until logged back in
    await agentA.post('/api/v1/auth/logout');
    const afterLogout = await agentA.get('/api/v1/auth/me');
    expect(afterLogout.status).toBe(401);

    const loginA = await agentA.post('/api/v1/auth/login').send({
      email: 'alice@atria.edu',
      password: 'Password123'
    });
    expect(loginA.status).toBe(200);

    regOtpSpy.mockRestore();
  });

  it('enforces RBAC so standard users cannot access admin endpoints', async () => {
    const res = await agentA.get('/api/v1/admin/overview');
    expect(res.status).toBe(403);
  });

  it('validates image uploads via magic bytes and protects private images', async () => {
    // Reject disguised SVG
    const fakePng = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
    const badUpload = await agentB
      .post('/api/v1/uploads/images?visibility=private')
      .attach('image', fakePng, { filename: 'evil.png', contentType: 'image/png' });
    expect(badUpload.status).toBe(400);

    // Accept genuine PNG magic bytes
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
      0x52
    ]);
    const goodUpload = await agentB
      .post('/api/v1/uploads/images?visibility=private')
      .attach('image', validPng, { filename: 'proof.png', contentType: 'image/png' });
    expect(goodUpload.status).toBe(201);
    privateUploadId = goodUpload.body.data.file.fileId;

    const goodPublicUpload = await agentB
      .post('/api/v1/uploads/images?visibility=public')
      .attach('image', validPng, { filename: 'found-item.png', contentType: 'image/png' });
    expect(goodPublicUpload.status).toBe(201);
    publicUpload = goodPublicUpload.body.data.file;
  });

  it('supports lost & found report CRUD, keeps private evidence hidden publicly, and generates matches', async () => {
    const lostRes = await agentA.post('/api/v1/reports').send({
      type: 'lost',
      category: 'electronics',
      title: 'Sony WH-1000XM5 Headphones',
      description: 'Matte black Sony wireless noise cancelling headphones in grey case.',
      primaryColor: 'black',
      brand: 'Sony',
      modelName: 'WH-1000XM5',
      locationZone: 'Main Library',
      locationDetail: 'Floor 2 quiet desks',
      incidentDate: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
      confidentialNotes: 'Spacecraft sticker inside mesh pocket'
    });
    expect(lostRes.status).toBe(201);
    lostReportId = lostRes.body.data.report.id;

    // Found report without required publicImage must be rejected with 400 VALIDATION_ERROR
    const missingPhotoFound = await agentB.post('/api/v1/reports').send({
      type: 'found',
      category: 'electronics',
      title: 'Missing Photo Headphones',
      description: 'Attempting to submit found item without required item photograph.',
      primaryColor: 'black',
      locationZone: 'Main Library',
      locationDetail: 'Second floor study desks',
      incidentDate: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      verificationPrompts: [{ question: 'Sticker inside case?', answer: 'Spacecraft' }]
    });
    expect(missingPhotoFound.status).toBe(400);
    expect(missingPhotoFound.body.error.code).toBe('VALIDATION_ERROR');

    // Found report by User B with required publicImage, private prompt & private image
    const foundRes = await agentB.post('/api/v1/reports').send({
      type: 'found',
      category: 'electronics',
      title: 'Black Sony Wireless Headphones in Case',
      description: 'Found matte black Sony over-ear headphones in grey case at library.',
      primaryColor: 'black',
      brand: 'Sony',
      modelName: 'WH-1000XM5',
      locationZone: 'Main Library',
      locationDetail: 'Second floor study desks',
      incidentDate: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      custodyLocation: 'Main Library Desk',
      publicImage: {
        fileId: publicUpload.fileId,
        url: publicUpload.url,
        mimeType: publicUpload.mimeType,
        sizeBytes: publicUpload.sizeBytes
      },
      confidentialNotes: 'Silver spacecraft sticker inside zip mesh pocket',
      verificationPrompts: [
        {
          question: 'What sticker is inside the carrying case mesh pocket?',
          answer: 'Spacecraft'
        }
      ],
      privateImage: {
        fileId: privateUploadId,
        mimeType: 'image/png',
        sizeBytes: 16
      }
    });
    expect(foundRes.status).toBe(201);
    expect(foundRes.body.data.matchesGenerated).toBeGreaterThanOrEqual(1);
    foundReportId = foundRes.body.data.report.id;

    // Public detail (User C / unauthenticated) must NOT expose confidentialNotes, answerHash, answerEncrypted, or phoneNumber
    const publicList = await request(app).get('/api/v1/reports');
    expect(publicList.status).toBe(200);
    expect(JSON.stringify(publicList.body)).not.toContain('9876543211');

    const publicDetail = await agentC.get(`/api/v1/reports/${foundReportId}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data.privateEvidence).toBeUndefined();
    expect(JSON.stringify(publicDetail.body)).not.toContain('9876543211');
    const prompts = publicDetail.body.data.report.verificationPromptsPublic;
    expect(prompts).toHaveLength(1);
    expect(prompts[0].answerHash).toBeUndefined();
    expect(prompts[0].answerEncrypted).toBeUndefined();
    promptId = prompts[0].promptId;

    // Owner detail must ALSO never return raw expected answers (answerHash / answerEncrypted)
    const ownerDetail = await agentB.get(`/api/v1/reports/${foundReportId}`);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.data.privateEvidence.verificationPrompts[0].answerHash).toBeUndefined();
    expect(ownerDetail.body.data.privateEvidence.verificationPrompts[0].answerEncrypted).toBeUndefined();

    // Private image blocked for User C, allowed for owner User B
    const deniedImg = await agentC.get(`/api/v1/uploads/private/${privateUploadId}`);
    expect(deniedImg.status).toBe(403);
    const allowedImg = await agentB.get(`/api/v1/uploads/private/${privateUploadId}`);
    expect(allowedImg.status).toBe(200);

    // User A sees match, User C gets 403 on User A's match
    const matchesA = await agentA.get('/api/v1/matches');
    expect(matchesA.status).toBe(200);
    expect(matchesA.body.data.items.length).toBeGreaterThanOrEqual(1);
    matchId = matchesA.body.data.items[0].id;
    expect(matchesA.body.data.items[0].score).toBeGreaterThanOrEqual(72);

    const forbiddenMatch = await agentC.get(`/api/v1/matches/${matchId}`);
    expect(forbiddenMatch.status).toBe(403);

    // Edit lost report and verify update works
    const editRes = await agentA.patch(`/api/v1/reports/${lostReportId}`).send({
      locationDetail: 'Floor 2 quiet desks near window'
    });
    expect(editRes.status).toBe(200);
  });

  it('prevents self-claiming, keeps mismatches submitted for manual review, and auto-approves + dispatches dual contacts when all prompts verify', async () => {
    const contactSpy = vi
      .spyOn(contactNotificationService, 'sendApprovalContactMessages')
      .mockResolvedValue({
        emailSent: true,
        whatsappSent: false,
        finderWhatsappLink: 'https://wa.me/919876543210',
        claimantWhatsappLink: 'https://wa.me/919876543211'
      });

    // Self-claim blocked
    const selfClaim = await agentB.post('/api/v1/claims').send({
      foundReportId,
      answers: [{ promptId, answer: 'Spacecraft' }],
      supportingEvidence: 'Testing self claim block'
    });
    expect(selfClaim.status).toBe(403);

    // Charlie submits wrong answer -> NOT auto-approved (stays submitted)
    const wrongClaim = await agentC.post('/api/v1/claims').send({
      foundReportId,
      answers: [{ promptId, answer: 'Butterfly' }],
      supportingEvidence: 'I think it has a butterfly sticker inside.'
    });
    expect(wrongClaim.status).toBe(201);
    expect(wrongClaim.body.data.claim.status).toBe('submitted');
    expect(contactSpy).not.toHaveBeenCalled();
    // Security: claimant must NEVER see promptEvaluationSummary or automatedCheck
    expect(wrongClaim.body.data.claim.automatedCheck).toBeUndefined();
    expect(wrongClaim.body.data.claim.promptEvaluationSummary).toBeUndefined();

    // Duplicate active claim by Charlie blocked
    const dupClaim = await agentC.post('/api/v1/claims').send({
      foundReportId,
      answers: [{ promptId, answer: 'Dragon' }],
      supportingEvidence: 'Trying to guess a second time.'
    });
    expect(dupClaim.status).toBe(409);

    // Finder Bob checks incoming claims and sees ALL_CONFIDENTIAL_PROMPTS_FAILED flag
    const incomingB = await agentB.get('/api/v1/claims/incoming');
    expect(incomingB.status).toBe(200);
    const charlieClaim = incomingB.body.data.items.find(
      (c: { id: string }) => c.id === wrongClaim.body.data.claim.id
    );
    expect(charlieClaim.automatedCheck.matchedPrompts).toBe(0);
    expect(charlieClaim.automatedCheck.inconsistencyFlags).toContain('ALL_CONFIDENTIAL_PROMPTS_FAILED');

    // Bob rejects Charlie's claim
    const rejectRes = await agentB.post(`/api/v1/claims/${charlieClaim.id}/review`).send({
      decision: 'rejected',
      reviewNote: 'Verification details did not match.'
    });
    expect(rejectRes.status).toBe(200);

    // Repeat attempt by previously rejected Charlie raises MULTIPLE_CLAIM_ATTEMPTS -> stays submitted (no auto-approve)
    const retryCharlie = await agentC.post('/api/v1/claims').send({
      foundReportId,
      answers: [{ promptId, answer: 'Spacecraft' }],
      supportingEvidence: 'Retrying after guessing the sticker.'
    });
    expect(retryCharlie.status).toBe(201);
    expect(retryCharlie.body.data.claim.status).toBe('submitted');
    expect(contactSpy).not.toHaveBeenCalled();

    const rejectRetry = await agentB.post(`/api/v1/claims/${retryCharlie.body.data.claim.id}/review`).send({
      decision: 'rejected',
      reviewNote: 'Repeated guess rejected.'
    });
    expect(rejectRetry.status).toBe(200);

    // Alice submits valid first claim with extra filler phrasing -> semantic matcher matches 1/1 -> AUTO-APPROVED!
    const validClaim = await agentA.post('/api/v1/claims').send({
      foundReportId,
      lostReportId,
      matchId,
      answers: [{ promptId, answer: 'it has a silver spacecraft sticker inside' }],
      supportingEvidence: 'Purchased at Sony Center; green velcro tie on cable.'
    });
    expect(validClaim.status).toBe(201);
    expect(validClaim.body.data.claim.status).toBe('approved');
    expect(validClaim.body.data.claim.promptEvaluationSummary).toBeUndefined();
    claimAId = validClaim.body.data.claim.id;

    // Dual notification dispatcher triggered with finder & claimant phone numbers and recovery code
    expect(contactSpy).toHaveBeenCalledTimes(1);
    expect(contactSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        finder: expect.objectContaining({ phoneNumber: '+919876543211' }),
        claimant: expect.objectContaining({ phoneNumber: '+919876543210' }),
        recovery: expect.objectContaining({ confirmationCode: expect.any(String) })
      })
    );
    contactSpy.mockRestore();

    // Finder Bob inspects Alice's claim and sees semantic match + submittedAnswer decrypted for review + approved status
    const incomingWithAlice = await agentB.get('/api/v1/claims/incoming');
    expect(incomingWithAlice.status).toBe(200);
    const aliceIncoming = incomingWithAlice.body.data.items.find(
      (c: { id: string }) => c.id === claimAId
    );
    expect(aliceIncoming.status).toBe('approved');
    expect(aliceIncoming.automatedCheck.matchedPrompts).toBe(1);
    expect(aliceIncoming.promptEvaluationSummary[0].matched).toBe(true);
    expect(aliceIncoming.promptEvaluationSummary[0].matchType).toBe('semantic');
    expect(aliceIncoming.promptEvaluationSummary[0].submittedAnswer).toBe(
      'it has a silver spacecraft sticker inside'
    );

    // Recovery record was automatically created during auto-approval
    const aliceRecoveries = await agentA.get('/api/v1/recoveries');
    expect(aliceRecoveries.status).toBe(200);
    expect(aliceRecoveries.body.data.items.length).toBe(1);
    const autoRecA = aliceRecoveries.body.data.items[0];
    recoveryId = autoRecA.id;
    expect(autoRecA.counterpartName).toBe('Bob Finder');
    expect(autoRecA.counterpartPhone).toBe('+919876543211');
    expect(autoRecA.whatsappUrl).toMatch(/^https:\/\/wa\.me\/919876543211\?text=/);

    const bobRecoveries = await agentB.get('/api/v1/recoveries');
    expect(bobRecoveries.status).toBe(200);
    expect(bobRecoveries.body.data.items[0].counterpartName).toBe('Alice Owner');
    expect(bobRecoveries.body.data.items[0].counterpartPhone).toBe('+919876543210');
    expect(bobRecoveries.body.data.items[0].whatsappUrl).toMatch(
      /^https:\/\/wa\.me\/919876543210\?text=/
    );

    // Report is now reserved; editing is locked (409)
    const lockedEdit = await agentB.patch(`/api/v1/reports/${foundReportId}`).send({
      title: 'Changed title'
    });
    expect(lockedEdit.status).toBe(409);

    // Competing claim cannot be submitted while reserved (409)
    const competing = await agentC.post('/api/v1/claims').send({
      foundReportId,
      answers: [{ promptId, answer: 'Spacecraft' }],
      supportingEvidence: 'Late competing claim attempt.'
    });
    expect(competing.status).toBe(409);
  });

  it('executes single-use handover confirmation, blocks code reuse, and syncs notifications & states', async () => {
    // Claimant Alice fetches recovery record and sees confirmationCode
    const aliceRec = await agentA.get(`/api/v1/recoveries/${recoveryId}`);
    expect(aliceRec.status).toBe(200);
    recoveryCode = aliceRec.body.data.recovery.confirmationCode;
    expect(recoveryCode).toBeTruthy();

    // Finder Bob does NOT receive Alice's confirmationCode before handover
    const bobRec = await agentB.get(`/api/v1/recoveries/${recoveryId}`);
    expect(bobRec.status).toBe(200);
    expect(bobRec.body.data.recovery.confirmationCode).toBeUndefined();

    // Unrelated Charlie blocked from recovery record
    const charlieRec = await agentC.get(`/api/v1/recoveries/${recoveryId}`);
    expect(charlieRec.status).toBe(403);

    // Wrong code fails with 400 and increments failedAttempts
    const wrongConfirm = await agentB
      .post(`/api/v1/recoveries/${recoveryId}/confirm`)
      .send({ confirmationCode: 'WRONG-CODE' });
    expect(wrongConfirm.status).toBe(400);

    // Valid code completes handover
    const validConfirm = await agentB
      .post(`/api/v1/recoveries/${recoveryId}/confirm`)
      .send({ confirmationCode: recoveryCode });
    expect(validConfirm.status).toBe(200);
    expect(validConfirm.body.data.recovery.status).toBe('completed');

    // Code reuse blocked (409)
    const reuse = await agentB
      .post(`/api/v1/recoveries/${recoveryId}/confirm`)
      .send({ confirmationCode: recoveryCode });
    expect(reuse.status).toBe(409);

    // Verify claim & reports transitioned to completed / recovered
    const claimCheck = await agentA.get(`/api/v1/claims/${claimAId}`);
    expect(claimCheck.body.data.claim.status).toBe('completed');

    const foundCheck = await agentB.get(`/api/v1/reports/${foundReportId}`);
    expect(foundCheck.body.data.report.status).toBe('recovered');

    const lostCheck = await agentA.get(`/api/v1/reports/${lostReportId}`);
    expect(lostCheck.body.data.report.status).toBe('recovered');

    // Notifications persisted and readable
    const notifA = await agentA.get('/api/v1/notifications');
    expect(notifA.status).toBe(200);
    expect(notifA.body.data.items.length).toBeGreaterThanOrEqual(2);

    const markAll = await agentA.patch('/api/v1/notifications/read-all');
    expect(markAll.status).toBe(200);
  });

  it('supports archival of eligible reports and admin moderation, suspension, and audit logs', async () => {
    // Create disposable report and archive it
    const tempReport = await agentA.post('/api/v1/reports').send({
      type: 'lost',
      category: 'keys',
      title: 'Dorm Keychain with Brass Tag',
      description: 'Lost silver dorm key on blue lanyard near engineering.',
      primaryColor: 'silver',
      locationZone: 'Engineering Block',
      locationDetail: 'Lobby stairs',
      incidentDate: new Date().toISOString()
    });
    expect(tempReport.status).toBe(201);
    const tempId = tempReport.body.data.report.id;

    // Flag by Bob
    const flagRes = await agentB.post(`/api/v1/reports/${tempId}/flag`).send({
      reason: 'Duplicate submission check'
    });
    expect(flagRes.status).toBe(200);

    // Admin signs in
    const adminLogin = await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin@atria.edu',
      password: 'AdminPass!2026'
    });
    expect(adminLogin.status).toBe(200);

    const flagged = await adminAgent.get('/api/v1/admin/reports/flagged');
    expect(flagged.status).toBe(200);
    expect(flagged.body.data.items.some((r: { id: string }) => r.id === tempId)).toBe(true);

    const moderated = await adminAgent.post(`/api/v1/admin/reports/${tempId}/moderate`).send({
      action: 'clear_flag',
      moderationNote: 'Verified legitimate report'
    });
    expect(moderated.status).toBe(200);

    // Owner archives report
    const archived = await agentA.delete(`/api/v1/reports/${tempId}`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.report.status).toBe('archived');

    // Admin suspends Charlie and verifies Charlie's session is revoked
    const usersList = await adminAgent.get('/api/v1/admin/users');
    const charlieUser = usersList.body.data.items.find(
      (u: { email: string }) => u.email === 'charlie@atria.edu'
    );
    const suspendRes = await adminAgent
      .patch(`/api/v1/admin/users/${charlieUser.id}/status`)
      .send({ status: 'suspended', reason: 'Repeated fraudulent claims' });
    expect(suspendRes.status).toBe(200);

    const charlieMe = await agentC.get('/api/v1/auth/me');
    expect(charlieMe.status).toBe(401);

    const auditLogs = await adminAgent.get('/api/v1/admin/audit-logs');
    expect(auditLogs.status).toBe(200);
    expect(auditLogs.body.data.items.length).toBeGreaterThanOrEqual(5);

    // Invalid ObjectId returns clean 400
    const badId = await agentA.get('/api/v1/reports/not-an-object-id');
    expect(badId.status).toBe(400);

    // Verify recovery count in DB
    const completedCount = await RecoveryRecordModel.countDocuments({ status: 'completed' });
    expect(completedCount).toBe(1);
  });

  it('keeps partial-match claims in submitted state for manual finder approval and dispatches contacts upon approval', async () => {
    const manualSpy = vi
      .spyOn(contactNotificationService, 'sendApprovalContactMessages')
      .mockResolvedValue({ emailSent: true, whatsappSent: false });

    const twoPromptFound = await agentB.post('/api/v1/reports').send({
      type: 'found',
      category: 'wallets',
      title: 'Blue Leather Cardholder',
      description: 'Found dark blue leather cardholder near Science Lobby.',
      primaryColor: 'blue',
      locationZone: 'Science Building',
      locationDetail: 'Atrium desk',
      incidentDate: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      custodyLocation: 'Campus Security Desk',
      publicImage: {
        fileId: publicUpload.fileId,
        url: publicUpload.url,
        mimeType: publicUpload.mimeType,
        sizeBytes: publicUpload.sizeBytes
      },
      verificationPrompts: [
        { question: 'Card inside?', answer: 'Library' },
        { question: 'ZIP code printed on card?', answer: '560001' }
      ]
    });
    expect(twoPromptFound.status).toBe(201);
    const twoPromptId = twoPromptFound.body.data.report.id;
    const detail = await agentA.get(`/api/v1/reports/${twoPromptId}`);
    const pList = detail.body.data.report.verificationPromptsPublic as Array<{ promptId: string }>;

    // Alice matches 1 of 2 prompts -> must NOT auto-approve
    const partialClaim = await agentA.post('/api/v1/claims').send({
      foundReportId: twoPromptId,
      answers: [
        { promptId: pList[0]!.promptId, answer: 'Library' },
        { promptId: pList[1]!.promptId, answer: '560002' }
      ],
      supportingEvidence: 'It has my campus library card inside.'
    });
    expect(partialClaim.status).toBe(201);
    expect(partialClaim.body.data.claim.status).toBe('submitted');
    expect(manualSpy).not.toHaveBeenCalled();

    // Claimant cannot approve own partial claim
    const selfApprove = await agentA
      .post(`/api/v1/claims/${partialClaim.body.data.claim.id}/review`)
      .send({ decision: 'approved' });
    expect(selfApprove.status).toBe(403);

    // Finder Bob approves manually -> triggers dual notification dispatcher
    const bobApprove = await agentB
      .post(`/api/v1/claims/${partialClaim.body.data.claim.id}/review`)
      .send({ decision: 'approved', reviewNote: 'Verified manually in person.' });
    expect(bobApprove.status).toBe(200);
    expect(bobApprove.body.data.claim.status).toBe('approved');
    expect(manualSpy).toHaveBeenCalledTimes(1);
    manualSpy.mockRestore();
  });

  it('resets password via email OTP verification, revokes active sessions, and blocks OTP/token reuse', async () => {
    let capturedOtp = '';
    const otpSpy = vi
      .spyOn(contactNotificationService, 'sendPasswordResetOtpEmail')
      .mockImplementation(async (input) => {
        capturedOtp = input.otp;
        return true;
      });

    // Ensure Alice is logged in before reset so we can verify session revocation
    const preLogin = await agentA.post('/api/v1/auth/login').send({
      email: 'alice@atria.edu',
      password: 'Password123'
    });
    expect(preLogin.status).toBe(200);

    const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'alice@atria.edu'
    });
    expect(forgotRes.status).toBe(200);
    expect(otpSpy).toHaveBeenCalledTimes(1);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    // Wrong OTP is rejected
    const wrongOtpRes = await request(app).post('/api/v1/auth/verify-reset-otp').send({
      email: 'alice@atria.edu',
      otp: capturedOtp === '000000' ? '111111' : '000000'
    });
    expect(wrongOtpRes.status).toBe(400);

    // Correct OTP issues a single-use resetToken
    const verifyRes = await request(app).post('/api/v1/auth/verify-reset-otp').send({
      email: 'alice@atria.edu',
      otp: capturedOtp
    });
    expect(verifyRes.status).toBe(200);
    const resetToken = verifyRes.body.data.resetToken as string;
    expect(typeof resetToken).toBe('string');

    // Complete password reset
    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'alice@atria.edu',
      resetToken,
      newPassword: 'ResetPass!2026'
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.reset).toBe(true);

    // Reset token cannot be reused
    const reuseRes = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'alice@atria.edu',
      resetToken,
      newPassword: 'AnotherPass!2026'
    });
    expect(reuseRes.status).toBe(400);

    // Existing session cookie was invalidated
    const oldSessionMe = await agentA.get('/api/v1/auth/me');
    expect(oldSessionMe.status).toBe(401);

    // Old password rejected, new password works
    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@atria.edu',
      password: 'Password123'
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await agentA.post('/api/v1/auth/login').send({
      email: 'alice@atria.edu',
      password: 'ResetPass!2026'
    });
    expect(newLogin.status).toBe(200);

    otpSpy.mockRestore();
  });
});
