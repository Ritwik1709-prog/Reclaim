import mongoose from 'mongoose';
import { AuditLogModel } from '../models/AuditLog.js';
import { ClaimModel } from '../models/Claim.js';
import { MatchModel } from '../models/Match.js';
import { RecoveryRecordModel } from '../models/RecoveryRecord.js';
import { ReportModel } from '../models/Report.js';
import { SessionModel } from '../models/Session.js';
import { UserModel } from '../models/User.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { revokeUserSessions } from './authService.js';
import { reviewClaim } from './claimService.js';
import { inspectDatabaseIntegrity } from './integrityService.js';
import { createNotification } from './notificationService.js';
import { toPublicReportDTO } from './reportService.js';
import { cleanupOrphanedUploads } from './uploadService.js';

export async function getAdminOverview() {
  const [
    totalUsers,
    suspendedUsers,
    activeReports,
    flaggedReports,
    recoveredItems,
    disputedClaims,
    pendingClaims
  ] = await Promise.all([
    UserModel.countDocuments({}),
    UserModel.countDocuments({ status: 'suspended' }),
    ReportModel.countDocuments({ status: { $in: ['active', 'claim_pending', 'reserved'] } }),
    ReportModel.countDocuments({ flaggedForReview: true, status: { $ne: 'removed' } }),
    RecoveryRecordModel.countDocuments({ status: 'completed' }),
    ClaimModel.countDocuments({ status: 'disputed' }),
    ClaimModel.countDocuments({ status: { $in: ['submitted', 'under_review'] } })
  ]);

  return {
    metrics: {
      totalUsers,
      suspendedUsers,
      activeReports,
      flaggedReports,
      recoveredItems,
      disputedClaims,
      pendingClaims
    }
  };
}

export async function listFlaggedAndModeratedReports() {
  const reports = await ReportModel.find({
    $or: [{ flaggedForReview: true }, { status: 'removed' }]
  })
    .sort({ updatedAt: -1 })
    .limit(50)
    .populate('reporterId', 'fullName')
    .lean();

  return reports.map((r) => ({
    ...toPublicReportDTO(r as never),
    flagReason: r.flagReason,
    moderationNote: r.moderationNote
  }));
}

export async function moderateReport(
  reportId: string,
  adminId: string,
  input: { action: 'clear_flag' | 'archive' | 'remove' | 'restore'; moderationNote: string },
  requestId?: string
) {
  const report = await ReportModel.findById(reportId);
  if (!report) throw new NotFoundError('Report not found');

  if (report.status === 'reserved' && (input.action === 'archive' || input.action === 'remove')) {
    throw new ConflictError(
      'Cannot archive or remove a report with an active reserved claim',
      'REPORT_RESERVED'
    );
  }

  switch (input.action) {
    case 'clear_flag':
      report.flaggedForReview = false;
      report.flagReason = undefined;
      break;
    case 'archive':
      report.status = 'archived';
      report.archivedAt = new Date();
      report.flaggedForReview = false;
      await MatchModel.deleteMany({
        $or: [{ lostReportId: report._id }, { foundReportId: report._id }]
      });
      break;
    case 'remove':
      report.status = 'removed';
      report.flaggedForReview = false;
      await MatchModel.deleteMany({
        $or: [{ lostReportId: report._id }, { foundReportId: report._id }]
      });
      break;
    case 'restore':
      report.status = 'active';
      report.flaggedForReview = false;
      break;
  }

  report.moderationNote = input.moderationNote;
  await report.save();

  await createNotification({
    userId: report.reporterId,
    type: 'moderation_action',
    title: 'Report moderation update',
    message: `Campus administration updated "${report.title}" (${input.action}): ${input.moderationNote}`,
    resourceType: 'report',
    resourceId: report._id
  });

  await recordAudit({
    actorId: adminId,
    actorRole: 'admin',
    action: `admin.report.${input.action}`,
    entityType: 'report',
    entityId: report._id.toString(),
    outcome: 'success',
    metadata: { moderationNote: input.moderationNote },
    requestId
  });

  return toPublicReportDTO(report);
}

export async function listDisputedAndFlaggedClaims() {
  const claims = await ClaimModel.find({
    $or: [
      { status: 'disputed' },
      { 'automatedCheck.inconsistencyFlags.0': { $exists: true }, status: { $in: ['submitted', 'under_review'] } }
    ]
  })
    .sort({ updatedAt: -1 })
    .limit(50)
    .populate('foundReportId', 'title status')
    .populate('claimantId', 'fullName email')
    .populate('finderId', 'fullName email')
    .lean();

  return claims.map((c) => ({
    id: c._id.toString(),
    foundReport: c.foundReportId,
    claimant: c.claimantId,
    finder: c.finderId,
    status: c.status,
    automatedCheck: c.automatedCheck,
    disputeReason: c.disputeReason,
    reviewNote: c.reviewNote,
    attemptNumber: c.attemptNumber,
    createdAt: c.createdAt
  }));
}

export async function resolveDisputedClaim(
  claimId: string,
  adminId: string,
  input: {
    decision: 'under_review' | 'approved' | 'rejected';
    reviewNote: string;
    handoverInstructions?: string;
    collectionPoint?: string;
  },
  requestId?: string
) {
  return reviewClaim(claimId, adminId, 'admin', input, requestId);
}

export async function listUsersForAdmin(page = 1, limit = 25) {
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    UserModel.find({})
      .select('fullName email guardId role affiliation status suspensionReason lastLoginAt createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserModel.countDocuments({})
  ]);

  return {
    items: users.map((u) => ({
      id: u._id.toString(),
      fullName: u.fullName,
      email: u.email,
      guardId: u.guardId,
      role: u.role,
      affiliation: u.affiliation,
      status: u.status,
      suspensionReason: u.suspensionReason,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function setUserStatus(
  targetUserId: string,
  adminId: string,
  input: { status: 'active' | 'suspended'; reason?: string },
  requestId?: string
) {
  if (targetUserId === adminId) {
    throw new ConflictError('Administrators cannot suspend their own account');
  }

  const user = await UserModel.findById(targetUserId);
  if (!user) throw new NotFoundError('User not found');

  user.status = input.status;
  user.suspensionReason = input.status === 'suspended' ? input.reason : undefined;
  await user.save();

  if (input.status === 'suspended') {
    await SessionModel.updateMany(
      { userId: new mongoose.Types.ObjectId(targetUserId), revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }

  await recordAudit({
    actorId: adminId,
    actorRole: 'admin',
    action: `admin.user.${input.status}`,
    entityType: 'user',
    entityId: user._id.toString(),
    outcome: 'success',
    metadata: { reason: input.reason },
    requestId
  });

  return {
    id: user._id.toString(),
    status: user.status,
    suspensionReason: user.suspensionReason
  };
}

export async function adminRevokeUserSessions(
  targetUserId: string,
  adminId: string,
  requestId?: string
) {
  const user = await UserModel.findById(targetUserId).select('_id');
  if (!user) throw new NotFoundError('User not found');
  return revokeUserSessions(targetUserId, adminId, 'admin', requestId);
}

export async function runAdminIntegrityAudit() {
  return inspectDatabaseIntegrity();
}

export async function runAdminOrphanCleanup(adminId: string, requestId?: string) {
  const result = await cleanupOrphanedUploads(24);
  await recordAudit({
    actorId: adminId,
    actorRole: 'admin',
    action: 'admin.uploads.cleanup_orphans',
    entityType: 'system',
    outcome: 'success',
    metadata: result,
    requestId
  });
  return result;
}

export async function listAuditLogs(page = 1, limit = 30) {
  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    AuditLogModel.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'fullName email role')
      .lean(),
    AuditLogModel.countDocuments({})
  ]);

  return {
    items: logs.map((l) => ({
      id: l._id.toString(),
      actor: l.actorId,
      actorRole: l.actorRole,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId?.toString(),
      outcome: l.outcome,
      metadata: l.metadata,
      requestId: l.requestId,
      createdAt: l.createdAt
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}
