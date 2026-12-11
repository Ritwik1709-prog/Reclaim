import mongoose from 'mongoose';
import { ClaimModel, type IClaim } from '../models/Claim.js';
import { PrivateEvidenceModel } from '../models/PrivateEvidence.js';
import { RecoveryRecordModel } from '../models/RecoveryRecord.js';
import { ReportModel } from '../models/Report.js';
import { UserModel } from '../models/User.js';
import { runInTransaction } from '../utils/transaction.js';
import { contactNotificationService } from './contactNotificationService.js';
import {
  decryptEvidence,
  encryptEvidence,
  generateRecoveryCode,
  hmacVerificationAnswer,
  sha256Hex,
  timingSafeHexEqual
} from '../utils/crypto.js';
import {
  evaluateVerificationAnswer,
  type AnswerMatchType
} from '../utils/answerMatcher.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError
} from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { createNotification } from './notificationService.js';
import { assertClaimTransition } from './stateMachine.js';

const MAX_CLAIM_ATTEMPTS_PER_REPORT = 3;

export interface ClaimDTO {
  id: string;
  foundReportId: string;
  foundReportTitle?: string;
  foundReportStatus?: string;
  lostReportId?: string;
  matchId?: string;
  claimantId: string;
  claimantName?: string;
  finderId: string;
  finderName?: string;
  status: IClaim['status'];
  attemptNumber: number;
  reviewNote?: string;
  disputeReason?: string;
  reviewedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  // Privileged fields only returned to authorized reviewer/admin or claimant (never exposing expected answers)
  automatedCheck?: {
    totalPrompts: number;
    matchedPrompts: number;
    verificationRatio: number;
    inconsistencyFlags: string[];
  };
  promptEvaluationSummary?: Array<{
    promptId: string;
    question: string;
    matched: boolean;
    matchType?: AnswerMatchType;
    confidence?: number;
    submittedAnswer?: string;
  }>;
  supportingEvidence?: string;
  privateAttachment?: {
    fileId: string;
    mimeType: string;
    sizeBytes: number;
  };
}

function toClaimDTO(
  claim: IClaim | (Record<string, unknown> & { _id: mongoose.Types.ObjectId }),
  viewerRole: 'claimant' | 'finder' | 'admin'
): ClaimDTO {
  const foundRef = claim.foundReportId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; title?: string; status?: string };
  const claimantRef = claim.claimantId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; fullName?: string };
  const finderRef = claim.finderId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; fullName?: string };

  const foundReportId =
    foundRef && typeof foundRef === 'object' && '_id' in foundRef
      ? foundRef._id.toString()
      : String(foundRef);
  const claimantId =
    claimantRef && typeof claimantRef === 'object' && '_id' in claimantRef
      ? claimantRef._id.toString()
      : String(claimantRef);
  const finderId =
    finderRef && typeof finderRef === 'object' && '_id' in finderRef
      ? finderRef._id.toString()
      : String(finderRef);

  const base: ClaimDTO = {
    id: claim._id.toString(),
    foundReportId,
    foundReportTitle:
      foundRef && typeof foundRef === 'object' && 'title' in foundRef
        ? foundRef.title
        : undefined,
    foundReportStatus:
      foundRef && typeof foundRef === 'object' && 'status' in foundRef
        ? foundRef.status
        : undefined,
    lostReportId: claim.lostReportId ? String(claim.lostReportId) : undefined,
    matchId: claim.matchId ? String(claim.matchId) : undefined,
    claimantId,
    claimantName:
      claimantRef && typeof claimantRef === 'object' && 'fullName' in claimantRef
        ? claimantRef.fullName
        : undefined,
    finderId,
    finderName:
      finderRef && typeof finderRef === 'object' && 'fullName' in finderRef
        ? finderRef.fullName
        : undefined,
    status: claim.status as IClaim['status'],
    attemptNumber: claim.attemptNumber as number,
    reviewNote: (claim.reviewNote as string | undefined) || undefined,
    disputeReason: (claim.disputeReason as string | undefined) || undefined,
    reviewedAt: claim.reviewedAt as Date | undefined,
    completedAt: claim.completedAt as Date | undefined,
    createdAt: claim.createdAt as Date,
    updatedAt: claim.updatedAt as Date
  };

  // Security rule: NEVER tell the claimant which individual confidential answer passed/failed
  if (viewerRole === 'finder' || viewerRole === 'admin') {
    base.automatedCheck = claim.automatedCheck as ClaimDTO['automatedCheck'];
    const rawResponses = (claim.promptResponses ?? []) as Array<{
      promptId: string;
      question: string;
      matched: boolean;
      matchType?: AnswerMatchType;
      confidence?: number;
      submittedAnswerEncrypted?: IClaim['supportingEvidenceEncrypted'];
    }>;
    base.promptEvaluationSummary = rawResponses.map((p) => ({
      promptId: p.promptId,
      question: p.question,
      matched: p.matched,
      matchType: p.matchType,
      confidence: p.confidence,
      submittedAnswer: p.submittedAnswerEncrypted
        ? decryptEvidence(p.submittedAnswerEncrypted)
        : undefined
    }));
    if (claim.supportingEvidenceEncrypted) {
      base.supportingEvidence = decryptEvidence(
        claim.supportingEvidenceEncrypted as IClaim['supportingEvidenceEncrypted']
      );
    }
    base.privateAttachment = claim.privateAttachment as ClaimDTO['privateAttachment'];
  } else if (viewerRole === 'claimant') {
    if (claim.supportingEvidenceEncrypted) {
      base.supportingEvidence = decryptEvidence(
        claim.supportingEvidenceEncrypted as IClaim['supportingEvidenceEncrypted']
      );
    }
    base.privateAttachment = claim.privateAttachment as ClaimDTO['privateAttachment'];
  }

  return base;
}

export async function submitClaim(
  claimantId: string,
  input: {
    foundReportId: string;
    lostReportId?: string;
    matchId?: string;
    answers: Array<{ promptId: string; answer: string }>;
    supportingEvidence: string;
    privateAttachment?: { fileId: string; mimeType: string; sizeBytes: number };
  },
  requestId?: string
) {
  const foundReport = await ReportModel.findById(input.foundReportId);
  if (!foundReport || foundReport.type !== 'found') {
    throw new NotFoundError('Found item report not found');
  }

  if (foundReport.reporterId.toString() === claimantId) {
    throw new ForbiddenError(
      'You cannot submit an ownership claim on your own found item report',
      'SELF_CLAIM_FORBIDDEN'
    );
  }

  if (!['active', 'claim_pending'].includes(foundReport.status)) {
    throw new ConflictError(
      `This item is currently "${foundReport.status}" and is not accepting new claims`,
      'REPORT_NOT_CLAIMABLE'
    );
  }

  // Check prior attempts by this claimant for this item
  const previousClaims = await ClaimModel.find({
    foundReportId: foundReport._id,
    claimantId: new mongoose.Types.ObjectId(claimantId)
  }).lean();

  const activeClaim = previousClaims.find((c) =>
    ['submitted', 'under_review', 'approved', 'disputed'].includes(c.status)
  );
  if (activeClaim) {
    throw new ConflictError(
      'You already have an active ownership claim for this found item',
      'DUPLICATE_ACTIVE_CLAIM'
    );
  }

  if (previousClaims.length >= MAX_CLAIM_ATTEMPTS_PER_REPORT) {
    throw new TooManyRequestsError(
      `Maximum claim attempts (${MAX_CLAIM_ATTEMPTS_PER_REPORT}) reached for this item`,
      'CLAIM_ATTEMPT_LIMIT'
    );
  }

  const evidence = await PrivateEvidenceModel.findOne({ reportId: foundReport._id }).lean();
  const prompts = evidence?.verificationPrompts ?? [];

  if (prompts.length > 0 && input.answers.length === 0) {
    throw new BadRequestError(
      'Answers to the confidential verification questions are required',
      'VERIFICATION_ANSWERS_REQUIRED'
    );
  }

  const answerByPrompt = new Map(input.answers.map((a) => [a.promptId, a.answer]));
  const promptResponses: IClaim['promptResponses'] = [];
  let matchedPrompts = 0;

  for (const prompt of prompts) {
    const provided = answerByPrompt.get(prompt.promptId) ?? '';
    const candidateHash = provided
      ? hmacVerificationAnswer(foundReport._id.toString(), prompt.promptId, provided)
      : '';
    const exactMatch = Boolean(candidateHash) && timingSafeHexEqual(candidateHash, prompt.answerHash);

    let matched = exactMatch;
    let matchType: AnswerMatchType = exactMatch ? 'exact' : 'none';
    let confidence = exactMatch ? 1.0 : 0;

    if (!exactMatch && provided && prompt.answerEncrypted) {
      const expectedRaw = decryptEvidence(prompt.answerEncrypted);
      const evalRes = evaluateVerificationAnswer(expectedRaw, provided);
      matched = evalRes.matched;
      matchType = evalRes.matchType;
      confidence = evalRes.confidence;
    }

    if (matched) matchedPrompts++;
    promptResponses.push({
      promptId: prompt.promptId,
      question: prompt.question,
      matched,
      matchType,
      confidence,
      submittedAnswerEncrypted: provided ? encryptEvidence(provided) : undefined
    });
  }

  const totalPrompts = prompts.length;
  const verificationRatio = totalPrompts === 0 ? 0 : Number((matchedPrompts / totalPrompts).toFixed(2));
  const inconsistencyFlags: string[] = [];

  if (totalPrompts > 0 && matchedPrompts === 0) {
    inconsistencyFlags.push('ALL_CONFIDENTIAL_PROMPTS_FAILED');
  } else if (totalPrompts > 0 && matchedPrompts < totalPrompts) {
    inconsistencyFlags.push('PARTIAL_PROMPT_MISMATCH');
  }
  if (previousClaims.length > 0) {
    inconsistencyFlags.push('MULTIPLE_CLAIM_ATTEMPTS');
  }

  const attemptNumber = previousClaims.length + 1;
  const allPromptsVerified = totalPrompts > 0 && matchedPrompts === totalPrompts;

  if (allPromptsVerified) {
    const claimId = new mongoose.Types.ObjectId();
    const rawCode = generateRecoveryCode();
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const now = new Date();

    const { claim, recovery, reservedReport } = await runInTransaction(async (session) => {
      const reserved = await ReportModel.findOneAndUpdate(
        {
          _id: foundReport._id,
          status: { $in: ['active', 'claim_pending'] }
        },
        {
          $set: {
            status: 'reserved',
            activeClaimId: claimId
          }
        },
        { new: true, session }
      );

      if (!reserved) {
        throw new ConflictError(
          'Another claim has already reserved or recovered this item',
          'COMPETING_CLAIM_CONFLICT'
        );
      }

      const collectionPoint = reserved.custodyLocation || 'Campus Security Desk';
      const handoverInstructions =
        'Ownership verified automatically. Coordinate pickup with your counterpart and verify the single-use confirmation code in person.';

      try {
        const claimDoc = new ClaimModel({
          _id: claimId,
          foundReportId: foundReport._id,
          lostReportId: input.lostReportId ? new mongoose.Types.ObjectId(input.lostReportId) : undefined,
          matchId: input.matchId ? new mongoose.Types.ObjectId(input.matchId) : undefined,
          claimantId: new mongoose.Types.ObjectId(claimantId),
          finderId: foundReport.reporterId,
          status: 'approved',
          reviewNote: 'Automatically approved: all confidential verification prompts matched.',
          reviewedAt: now,
          promptResponses,
          automatedCheck: {
            totalPrompts,
            matchedPrompts,
            verificationRatio,
            inconsistencyFlags
          },
          supportingEvidenceEncrypted: encryptEvidence(input.supportingEvidence),
          privateAttachment: input.privateAttachment,
          attemptNumber
        });
        await claimDoc.save({ session });

        const recoveryDoc = new RecoveryRecordModel({
          claimId: claimDoc._id,
          foundReportId: foundReport._id,
          lostReportId: claimDoc.lostReportId,
          claimantId: claimDoc.claimantId,
          finderId: claimDoc.finderId,
          status: 'pending',
          handoverInstructions,
          collectionPoint,
          codeHash: sha256Hex(rawCode),
          codeEncrypted: encryptEvidence(rawCode),
          codeExpiresAt: expiresAt
        });
        await recoveryDoc.save({ session });

        return { claim: claimDoc, recovery: recoveryDoc, reservedReport: reserved };
      } catch (err) {
        if (!session) {
          await ReportModel.updateOne(
            { _id: foundReport._id, activeClaimId: claimId },
            { $set: { status: foundReport.status }, $unset: { activeClaimId: '' } }
          ).catch(() => {});
          await ClaimModel.deleteOne({ _id: claimId }).catch(() => {});
        }
        throw err;
      }
    });

    await Promise.all([
      createNotification({
        userId: claim.claimantId,
        type: 'claim_approved',
        title: 'Ownership verified & claim auto-approved',
        message: `All verification answers matched for "${reservedReport.title}". Open Recovery & Handover to get your confirmation code and coordinate pickup.`,
        resourceType: 'recovery',
        resourceId: recovery._id
      }),
      createNotification({
        userId: claim.finderId,
        type: 'recovery_ready',
        title: 'Verified owner matched — handover ready',
        message: `All verification answers matched for "${reservedReport.title}". Open Recovery & Handover to coordinate meetup and confirm the claimant's code.`,
        resourceType: 'recovery',
        resourceId: recovery._id
      })
    ]);

    await recordAudit({
      actorId: claimantId,
      action: 'claim.auto_approve',
      entityType: 'claim',
      entityId: claim._id.toString(),
      outcome: 'success',
      metadata: {
        foundReportId: foundReport._id.toString(),
        recoveryId: recovery._id.toString(),
        attemptNumber,
        verificationRatio,
        inconsistencyFlags
      },
      requestId
    });

    const participants = await UserModel.find({
      _id: { $in: [foundReport.reporterId, new mongoose.Types.ObjectId(claimantId)] }
    })
      .select('fullName email phoneNumber')
      .lean();
    const finderDoc = participants.find(
      (u) => u._id.toString() === foundReport.reporterId.toString()
    );
    const claimantDoc = participants.find((u) => u._id.toString() === claimantId);

    if (finderDoc && claimantDoc) {
      await contactNotificationService
        .sendApprovalContactMessages({
          foundReport: {
            id: reservedReport._id.toString(),
            title: reservedReport.title,
            description: reservedReport.description,
            custodyLocation: reservedReport.custodyLocation,
            locationZone: reservedReport.locationZone
          },
          finder: {
            fullName: finderDoc.fullName,
            email: finderDoc.email,
            phoneNumber: finderDoc.phoneNumber
          },
          claimant: {
            fullName: claimantDoc.fullName,
            email: claimantDoc.email,
            phoneNumber: claimantDoc.phoneNumber
          },
          recovery: {
            id: recovery._id.toString(),
            collectionPoint: recovery.collectionPoint,
            codeExpiresAt: recovery.codeExpiresAt,
            confirmationCode: rawCode
          }
        })
        .catch(() => {});
    }

    return toClaimDTO(claim, 'claimant');
  }

  const claim = await ClaimModel.create({
    foundReportId: foundReport._id,
    lostReportId: input.lostReportId ? new mongoose.Types.ObjectId(input.lostReportId) : undefined,
    matchId: input.matchId ? new mongoose.Types.ObjectId(input.matchId) : undefined,
    claimantId: new mongoose.Types.ObjectId(claimantId),
    finderId: foundReport.reporterId,
    status: 'submitted',
    promptResponses,
    automatedCheck: {
      totalPrompts,
      matchedPrompts,
      verificationRatio,
      inconsistencyFlags
    },
    supportingEvidenceEncrypted: encryptEvidence(input.supportingEvidence),
    privateAttachment: input.privateAttachment,
    attemptNumber
  });

  if (foundReport.status === 'active') {
    await ReportModel.updateOne(
      { _id: foundReport._id, status: 'active' },
      { $set: { status: 'claim_pending' } }
    );
  }

  await createNotification({
    userId: foundReport.reporterId,
    type: 'claim_submitted',
    title: 'New ownership claim received',
    message: `A user submitted an ownership claim for "${foundReport.title}". Review their evidence before approving.`,
    resourceType: 'claim',
    resourceId: claim._id
  });

  await recordAudit({
    actorId: claimantId,
    action: 'claim.submit',
    entityType: 'claim',
    entityId: claim._id.toString(),
    outcome: 'success',
    metadata: {
      foundReportId: foundReport._id.toString(),
      attemptNumber,
      verificationRatio,
      inconsistencyFlags
    },
    requestId
  });

  return toClaimDTO(claim, 'claimant');
}

export async function listMyClaims(claimantId: string) {
  const claims = await ClaimModel.find({
    claimantId: new mongoose.Types.ObjectId(claimantId)
  })
    .sort({ createdAt: -1 })
    .populate('foundReportId', 'title status')
    .populate('finderId', 'fullName')
    .lean();

  return claims.map((c) => toClaimDTO(c as unknown as IClaim, 'claimant'));
}

export async function listIncomingClaims(finderId: string) {
  const claims = await ClaimModel.find({
    finderId: new mongoose.Types.ObjectId(finderId)
  })
    .sort({ createdAt: -1 })
    .populate('foundReportId', 'title status')
    .populate('claimantId', 'fullName')
    .lean();

  return claims.map((c) => toClaimDTO(c as unknown as IClaim, 'finder'));
}

export async function getClaimDetail(claimId: string, userId: string, userRole: string) {
  const claim = await ClaimModel.findById(claimId)
    .populate('foundReportId', 'title status')
    .populate('claimantId', 'fullName')
    .populate('finderId', 'fullName')
    .lean();

  if (!claim) {
    throw new NotFoundError('Claim not found');
  }

  const claimantId =
    typeof claim.claimantId === 'object' && '_id' in claim.claimantId
      ? (claim.claimantId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(claim.claimantId);
  const finderId =
    typeof claim.finderId === 'object' && '_id' in claim.finderId
      ? (claim.finderId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(claim.finderId);

  if (userRole === 'admin') {
    return toClaimDTO(claim as unknown as IClaim, 'admin');
  }
  if (userId === finderId) {
    return toClaimDTO(claim as unknown as IClaim, 'finder');
  }
  if (userId === claimantId) {
    return toClaimDTO(claim as unknown as IClaim, 'claimant');
  }

  throw new ForbiddenError('You are not authorized to view this claim');
}

export async function cancelClaim(claimId: string, userId: string, requestId?: string) {
  const claim = await ClaimModel.findById(claimId);
  if (!claim) throw new NotFoundError('Claim not found');

  if (claim.claimantId.toString() !== userId) {
    throw new ForbiddenError('Only the claimant can cancel this claim');
  }

  assertClaimTransition(claim.status, 'cancelled');
  claim.status = 'cancelled';
  await claim.save();

  // Revert report to active if no other pending claims remain
  const remaining = await ClaimModel.countDocuments({
    foundReportId: claim.foundReportId,
    status: { $in: ['submitted', 'under_review', 'disputed'] }
  });
  if (remaining === 0) {
    await ReportModel.updateOne(
      { _id: claim.foundReportId, status: 'claim_pending' },
      { $set: { status: 'active' } }
    );
  }

  await recordAudit({
    actorId: userId,
    action: 'claim.cancel',
    entityType: 'claim',
    entityId: claim._id.toString(),
    outcome: 'success',
    requestId
  });

  return toClaimDTO(claim, 'claimant');
}

export async function reviewClaim(
  claimId: string,
  reviewerId: string,
  reviewerRole: string,
  input: {
    decision: 'under_review' | 'approved' | 'rejected' | 'disputed';
    reviewNote?: string;
    disputeReason?: string;
    handoverInstructions?: string;
    collectionPoint?: string;
  },
  requestId?: string
) {
  const claim = await ClaimModel.findById(claimId);
  if (!claim) throw new NotFoundError('Claim not found');

  const isFinder = claim.finderId.toString() === reviewerId;
  const isAdmin = reviewerRole === 'admin';

  // Claimant can NEVER approve or reject their own claim
  if (!isFinder && !isAdmin) {
    throw new ForbiddenError('Only the found-item reporter or an administrator can review this claim');
  }
  if (claim.claimantId.toString() === reviewerId && !isAdmin) {
    throw new ForbiddenError('A claimant cannot review their own claim');
  }

  assertClaimTransition(claim.status, input.decision);

  if (input.decision === 'approved') {
    const rawCode = generateRecoveryCode();
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const instructions =
      input.handoverInstructions ||
      'Meet at the designated campus collection point and verify the recovery confirmation code in person.';
    const reviewedAt = new Date();
    const previousClaimStatus = claim.status;

    const { reservedReport, recovery } = await runInTransaction(async (session) => {
      // Atomic conditional update prevents two competing claims from simultaneously reserving the item
      const reserved = await ReportModel.findOneAndUpdate(
        {
          _id: claim.foundReportId,
          status: { $in: ['active', 'claim_pending'] }
        },
        {
          $set: {
            status: 'reserved',
            activeClaimId: claim._id
          }
        },
        { new: true, session }
      );

      if (!reserved) {
        throw new ConflictError(
          'Another claim has already reserved or recovered this item',
          'COMPETING_CLAIM_CONFLICT'
        );
      }

      try {
        claim.status = 'approved';
        claim.reviewerId = new mongoose.Types.ObjectId(reviewerId);
        claim.reviewNote = input.reviewNote;
        claim.reviewedAt = reviewedAt;
        await claim.save({ session });

        const recoveryDoc = new RecoveryRecordModel({
          claimId: claim._id,
          foundReportId: claim.foundReportId,
          lostReportId: claim.lostReportId,
          claimantId: claim.claimantId,
          finderId: claim.finderId,
          status: 'pending',
          handoverInstructions: instructions,
          collectionPoint:
            input.collectionPoint || reserved.custodyLocation || 'Campus Security Desk',
          codeHash: sha256Hex(rawCode),
          codeEncrypted: encryptEvidence(rawCode),
          codeExpiresAt: expiresAt
        });
        await recoveryDoc.save({ session });

        return { reservedReport: reserved, recovery: recoveryDoc };
      } catch (err) {
        if (!session) {
          claim.status = previousClaimStatus;
          await claim.save().catch(() => {});
          await ReportModel.updateOne(
            { _id: claim.foundReportId, activeClaimId: claim._id },
            { $set: { status: 'claim_pending' }, $unset: { activeClaimId: '' } }
          ).catch(() => {});
        }
        throw err;
      }
    });

    await Promise.all([
      createNotification({
        userId: claim.claimantId,
        type: 'claim_approved',
        title: 'Ownership claim approved',
        message: `Your claim for "${reservedReport.title}" was approved. Open Recovery & Handover to get your single-use confirmation code.`,
        resourceType: 'recovery',
        resourceId: recovery._id
      }),
      createNotification({
        userId: claim.finderId,
        type: 'recovery_ready',
        title: 'Handover ready for completion',
        message: `Claim approved for "${reservedReport.title}". Ask the claimant for their confirmation code during physical handover.`,
        resourceType: 'recovery',
        resourceId: recovery._id
      })
    ]);

    await recordAudit({
      actorId: reviewerId,
      actorRole: reviewerRole,
      action: 'claim.approve',
      entityType: 'claim',
      entityId: claim._id.toString(),
      outcome: 'success',
      metadata: { foundReportId: claim.foundReportId.toString(), recoveryId: recovery._id.toString() },
      requestId
    });

    const participants = await UserModel.find({
      _id: { $in: [claim.finderId, claim.claimantId] }
    })
      .select('fullName email phoneNumber')
      .lean();
    const finderDoc = participants.find((u) => u._id.toString() === claim.finderId.toString());
    const claimantDoc = participants.find((u) => u._id.toString() === claim.claimantId.toString());

    if (finderDoc && claimantDoc) {
      await contactNotificationService
        .sendApprovalContactMessages({
          foundReport: {
            id: reservedReport._id.toString(),
            title: reservedReport.title,
            description: reservedReport.description,
            custodyLocation: reservedReport.custodyLocation,
            locationZone: reservedReport.locationZone
          },
          finder: {
            fullName: finderDoc.fullName,
            email: finderDoc.email,
            phoneNumber: finderDoc.phoneNumber
          },
          claimant: {
            fullName: claimantDoc.fullName,
            email: claimantDoc.email,
            phoneNumber: claimantDoc.phoneNumber
          },
          recovery: {
            id: recovery._id.toString(),
            collectionPoint: recovery.collectionPoint,
            codeExpiresAt: recovery.codeExpiresAt,
            confirmationCode: rawCode
          }
        })
        .catch(() => {});
    }

    return {
      claim: toClaimDTO(claim, isAdmin ? 'admin' : 'finder'),
      recoveryId: recovery._id.toString()
    };
  }

  // Non-approval transitions: under_review, rejected, disputed
  claim.status = input.decision;
  claim.reviewerId = new mongoose.Types.ObjectId(reviewerId);
  if (input.reviewNote !== undefined) claim.reviewNote = input.reviewNote;
  if (input.disputeReason !== undefined) claim.disputeReason = input.disputeReason;
  claim.reviewedAt = new Date();
  await claim.save();

  if (input.decision === 'rejected') {
    const remainingPending = await ClaimModel.countDocuments({
      foundReportId: claim.foundReportId,
      status: { $in: ['submitted', 'under_review', 'disputed'] }
    });
    await ReportModel.updateOne(
      { _id: claim.foundReportId, status: { $in: ['claim_pending', 'reserved'] } },
      {
        $set: { status: remainingPending > 0 ? 'claim_pending' : 'active' },
        $unset: { activeClaimId: '' }
      }
    );
    await createNotification({
      userId: claim.claimantId,
      type: 'claim_rejected',
      title: 'Ownership claim not approved',
      message: input.reviewNote
        ? `Your claim was rejected: ${input.reviewNote}`
        : 'Your ownership claim was rejected after review.',
      resourceType: 'claim',
      resourceId: claim._id
    });
  } else if (input.decision === 'disputed') {
    await createNotification({
      userId: claim.claimantId,
      type: 'claim_disputed',
      title: 'Claim flagged for administrative dispute review',
      message: input.disputeReason || 'Your claim has been escalated to campus administration for review.',
      resourceType: 'claim',
      resourceId: claim._id
    });
  }

  await recordAudit({
    actorId: reviewerId,
    actorRole: reviewerRole,
    action: `claim.${input.decision}`,
    entityType: 'claim',
    entityId: claim._id.toString(),
    outcome: 'success',
    metadata: { foundReportId: claim.foundReportId.toString() },
    requestId
  });

  return {
    claim: toClaimDTO(claim, isAdmin ? 'admin' : 'finder')
  };
}
