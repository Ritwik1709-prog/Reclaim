import mongoose from 'mongoose';
import { ClaimModel } from '../models/Claim.js';
import { MatchModel } from '../models/Match.js';
import { RecoveryRecordModel, type IRecoveryRecord } from '../models/RecoveryRecord.js';
import { ReportModel } from '../models/Report.js';
import { decryptEvidence, sha256Hex, timingSafeHexEqual } from '../utils/crypto.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError
} from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { buildWhatsAppDeepLink } from './contactNotificationService.js';
import { createNotification } from './notificationService.js';
import { runInTransaction } from '../utils/transaction.js';

export interface RecoveryDTO {
  id: string;
  claimId: string;
  foundReportId: string;
  foundReportTitle?: string;
  lostReportId?: string;
  claimantId: string;
  claimantName?: string;
  finderId: string;
  finderName?: string;
  status: IRecoveryRecord['status'];
  handoverInstructions: string;
  collectionPoint?: string;
  codeExpiresAt: Date;
  failedAttempts: number;
  maxAttempts: number;
  completedAt?: Date;
  createdAt: Date;
  viewerRole: 'claimant' | 'finder' | 'admin';
  confirmationCode?: string;
  counterpartName?: string;
  counterpartPhone?: string;
  whatsappUrl?: string;
}

function toRecoveryDTO(
  record: IRecoveryRecord | (Record<string, unknown> & { _id: mongoose.Types.ObjectId }),
  viewerRole: 'claimant' | 'finder' | 'admin'
): RecoveryDTO {
  const foundRef = record.foundReportId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; title?: string };
  const claimantRef = record.claimantId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; fullName?: string; phoneNumber?: string };
  const finderRef = record.finderId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId; fullName?: string; phoneNumber?: string };

  const dto: RecoveryDTO = {
    id: record._id.toString(),
    claimId: String(record.claimId),
    foundReportId:
      foundRef && typeof foundRef === 'object' && '_id' in foundRef
        ? foundRef._id.toString()
        : String(foundRef),
    foundReportTitle:
      foundRef && typeof foundRef === 'object' && 'title' in foundRef
        ? foundRef.title
        : undefined,
    lostReportId: record.lostReportId ? String(record.lostReportId) : undefined,
    claimantId:
      claimantRef && typeof claimantRef === 'object' && '_id' in claimantRef
        ? claimantRef._id.toString()
        : String(claimantRef),
    claimantName:
      claimantRef && typeof claimantRef === 'object' && 'fullName' in claimantRef
        ? claimantRef.fullName
        : undefined,
    finderId:
      finderRef && typeof finderRef === 'object' && '_id' in finderRef
        ? finderRef._id.toString()
        : String(finderRef),
    finderName:
      finderRef && typeof finderRef === 'object' && 'fullName' in finderRef
        ? finderRef.fullName
        : undefined,
    status: record.status as IRecoveryRecord['status'],
    handoverInstructions: record.handoverInstructions as string,
    collectionPoint: (record.collectionPoint as string | undefined) || undefined,
    codeExpiresAt: record.codeExpiresAt as Date,
    failedAttempts: record.failedAttempts as number,
    maxAttempts: record.maxAttempts as number,
    completedAt: record.completedAt as Date | undefined,
    createdAt: record.createdAt as Date,
    viewerRole
  };

  // Only the verified claimant can view the single-use code while pending
  if (viewerRole === 'claimant' && record.status === 'pending' && record.codeEncrypted) {
    dto.confirmationCode = decryptEvidence(
      record.codeEncrypted as IRecoveryRecord['codeEncrypted']
    );
  }

  // Only reveal counterpart contact details to authorized finder/claimant on pending/completed RecoveryRecords
  if (
    (record.status === 'pending' || record.status === 'completed') &&
    (viewerRole === 'claimant' || viewerRole === 'finder')
  ) {
    const counterpartRef = viewerRole === 'claimant' ? finderRef : claimantRef;
    const counterpartName =
      counterpartRef && typeof counterpartRef === 'object' && 'fullName' in counterpartRef
        ? counterpartRef.fullName
        : undefined;
    const counterpartPhone =
      counterpartRef && typeof counterpartRef === 'object' && 'phoneNumber' in counterpartRef
        ? counterpartRef.phoneNumber
        : undefined;

    dto.counterpartName = counterpartName;
    dto.counterpartPhone = counterpartPhone;
    if (record.status === 'pending' && counterpartPhone) {
      const prefill =
        viewerRole === 'claimant'
          ? `Hi ${counterpartName || 'there'}, I am the verified owner for "${dto.foundReportTitle || 'our RECLAIM item'}". Let's coordinate meetup at ${dto.collectionPoint || 'Campus Security Desk'}.`
          : `Hi ${counterpartName || 'there'}, your RECLAIM ownership claim for "${dto.foundReportTitle || 'the found item'}" is approved! Let's coordinate meetup at ${dto.collectionPoint || 'Campus Security Desk'}.`;
      dto.whatsappUrl = buildWhatsAppDeepLink(counterpartPhone, prefill);
    }
  }

  return dto;
}

export async function listRecoveriesForUser(userId: string) {
  const oid = new mongoose.Types.ObjectId(userId);
  const records = await RecoveryRecordModel.find({
    $or: [{ claimantId: oid }, { finderId: oid }]
  })
    .sort({ createdAt: -1 })
    .populate('foundReportId', 'title')
    .populate('claimantId', 'fullName phoneNumber')
    .populate('finderId', 'fullName phoneNumber')
    .lean();

  return records.map((r) => {
    const claimantId =
      typeof r.claimantId === 'object' && '_id' in r.claimantId
        ? (r.claimantId as { _id: mongoose.Types.ObjectId })._id.toString()
        : String(r.claimantId);
    const viewerRole = claimantId === userId ? 'claimant' : 'finder';
    return toRecoveryDTO(r as unknown as IRecoveryRecord, viewerRole);
  });
}

export async function getRecoveryById(recoveryId: string, userId: string, userRole: string) {
  const record = await RecoveryRecordModel.findById(recoveryId)
    .populate('foundReportId', 'title')
    .populate('claimantId', 'fullName phoneNumber')
    .populate('finderId', 'fullName phoneNumber')
    .lean();

  if (!record) {
    throw new NotFoundError('Recovery record not found');
  }

  const claimantId =
    typeof record.claimantId === 'object' && '_id' in record.claimantId
      ? (record.claimantId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(record.claimantId);
  const finderId =
    typeof record.finderId === 'object' && '_id' in record.finderId
      ? (record.finderId as { _id: mongoose.Types.ObjectId })._id.toString()
      : String(record.finderId);

  if (userId === claimantId) {
    return toRecoveryDTO(record as unknown as IRecoveryRecord, 'claimant');
  }
  if (userId === finderId) {
    return toRecoveryDTO(record as unknown as IRecoveryRecord, 'finder');
  }
  if (userRole === 'admin') {
    return toRecoveryDTO(record as unknown as IRecoveryRecord, 'admin');
  }

  throw new ForbiddenError('You are not authorized to access this recovery workflow');
}

export async function confirmHandover(
  recoveryId: string,
  actorId: string,
  actorRole: string,
  confirmationCode: string,
  requestId?: string
) {
  const record = await RecoveryRecordModel.findById(recoveryId);
  if (!record) {
    throw new NotFoundError('Recovery record not found');
  }

  const isFinder = record.finderId.toString() === actorId;
  const isAdmin = actorRole === 'admin';
  if (!isFinder && !isAdmin) {
    throw new ForbiddenError(
      'Only the finder or campus administrator can confirm handover using the claimant code'
    );
  }

  if (record.status === 'completed') {
    throw new ConflictError('This recovery has already been completed', 'RECOVERY_ALREADY_COMPLETED');
  }

  if (record.status !== 'pending') {
    throw new ConflictError(
      `Recovery is "${record.status}" and cannot be confirmed`,
      'RECOVERY_NOT_PENDING'
    );
  }

  if (record.codeExpiresAt.getTime() < Date.now()) {
    record.status = 'expired';
    await record.save();
    throw new ConflictError('Recovery confirmation code has expired', 'RECOVERY_CODE_EXPIRED');
  }

  if (record.failedAttempts >= record.maxAttempts) {
    throw new TooManyRequestsError(
      'Maximum recovery confirmation attempts exceeded. Contact campus administration.',
      'RECOVERY_ATTEMPTS_EXCEEDED'
    );
  }

  const normalizedCode = confirmationCode.trim().toUpperCase();
  const submittedHash = sha256Hex(normalizedCode);

  if (!timingSafeHexEqual(submittedHash, record.codeHash)) {
    const updated = await RecoveryRecordModel.findOneAndUpdate(
      { _id: record._id, status: 'pending' },
      { $inc: { failedAttempts: 1 } },
      { new: true }
    );
    await recordAudit({
      actorId,
      actorRole,
      action: 'recovery.confirm_failed',
      entityType: 'recovery',
      entityId: record._id.toString(),
      outcome: 'failure',
      metadata: { failedAttempts: updated?.failedAttempts ?? record.failedAttempts + 1 },
      requestId
    });
    throw new BadRequestError('Invalid recovery confirmation code', 'INVALID_RECOVERY_CODE');
  }

  // Transactional atomic completion guard prevents double completion and partial state updates
  const completedAt = new Date();
  const completedRecord = await runInTransaction(async (session) => {
    const completed = await RecoveryRecordModel.findOneAndUpdate(
      { _id: record._id, status: 'pending' },
      {
        $set: {
          status: 'completed',
          confirmedByUserId: new mongoose.Types.ObjectId(actorId),
          completedAt
        }
      },
      { new: true, session }
    );

    if (!completed) {
      throw new ConflictError('This recovery has already been completed', 'RECOVERY_ALREADY_COMPLETED');
    }

    await Promise.all([
      ClaimModel.updateOne(
        { _id: record.claimId },
        { $set: { status: 'completed', completedAt } },
        { session }
      ),
      ReportModel.updateOne(
        { _id: record.foundReportId },
        { $set: { status: 'recovered', recoveredAt: completedAt } },
        { session }
      ),
      record.lostReportId
        ? ReportModel.updateOne(
          { _id: record.lostReportId, status: { $in: ['active', 'claim_pending', 'reserved'] } },
          { $set: { status: 'recovered', recoveredAt: completedAt } },
          { session }
        )
        : Promise.resolve(),
      // Reject any remaining open claims on the recovered item
      ClaimModel.updateMany(
        {
          foundReportId: record.foundReportId,
          _id: { $ne: record.claimId },
          status: { $in: ['submitted', 'under_review', 'disputed'] }
        },
        {
          $set: {
            status: 'rejected',
            reviewNote: 'Item was recovered by verified owner.',
            reviewedAt: completedAt
          }
        },
        { session }
      ),
      MatchModel.deleteMany({ foundReportId: record.foundReportId }, { session })
    ]);

    return completed;
  });

  await Promise.all([
    createNotification({
      userId: record.claimantId,
      type: 'recovery_completed',
      title: 'Item recovery completed',
      message: 'Your item handover has been confirmed and recorded in your recovery history.',
      resourceType: 'recovery',
      resourceId: record._id
    }),
    createNotification({
      userId: record.finderId,
      type: 'recovery_completed',
      title: 'Handover confirmed',
      message: 'Thank you for returning the item. The recovery record is now closed.',
      resourceType: 'recovery',
      resourceId: record._id
    })
  ]);

  await recordAudit({
    actorId,
    actorRole,
    action: 'recovery.complete',
    entityType: 'recovery',
    entityId: record._id.toString(),
    outcome: 'success',
    metadata: {
      claimId: record.claimId.toString(),
      foundReportId: record.foundReportId.toString()
    },
    requestId
  });

  return toRecoveryDTO(completedRecord, isAdmin ? 'admin' : 'finder');
}
