import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { ClaimModel } from '../models/Claim.js';
import { PrivateEvidenceModel } from '../models/PrivateEvidence.js';
import { RecoveryRecordModel } from '../models/RecoveryRecord.js';
import { ReportModel } from '../models/Report.js';
import { UploadedFileModel } from '../models/UploadedFile.js';

export interface IntegrityFinding {
  category:
    | 'reserved_without_approved_claim'
    | 'approved_without_recovery'
    | 'completed_recovery_incomplete_reports'
    | 'invalid_active_claim_ref'
    | 'orphaned_private_evidence'
    | 'orphaned_upload_records'
    | 'orphaned_local_disk_files'
    | 'duplicate_recovery_records';
  severity: 'critical' | 'warning';
  count: number;
  ids: string[];
  remediationHint: string;
}

export interface IntegrityAuditReport {
  checkedAt: string;
  healthy: boolean;
  totalIssues: number;
  findings: IntegrityFinding[];
}

export async function inspectDatabaseIntegrity(): Promise<IntegrityAuditReport> {
  const findings: IntegrityFinding[] = [];

  // 1 & 4. Reserved reports & invalid activeClaimId references
  const reservedOrLinkedReports = await ReportModel.find({
    $or: [{ status: 'reserved' }, { activeClaimId: { $exists: true } }]
  })
    .select('_id status activeClaimId')
    .lean();

  const reservedWithoutApprovedIds: string[] = [];
  const invalidActiveClaimIds: string[] = [];

  for (const report of reservedOrLinkedReports) {
    if (!report.activeClaimId) {
      if (report.status === 'reserved') {
        reservedWithoutApprovedIds.push(report._id.toString());
      }
      continue;
    }

    const activeClaim = await ClaimModel.findById(report.activeClaimId)
      .select('_id foundReportId status')
      .lean();

    if (!activeClaim || activeClaim.foundReportId.toString() !== report._id.toString()) {
      invalidActiveClaimIds.push(report._id.toString());
      continue;
    }

    if (report.status === 'reserved' && activeClaim.status !== 'approved') {
      reservedWithoutApprovedIds.push(report._id.toString());
    } else if (
      report.status !== 'reserved' &&
      report.status !== 'recovered' &&
      ['rejected', 'cancelled'].includes(activeClaim.status)
    ) {
      invalidActiveClaimIds.push(report._id.toString());
    }
  }

  findings.push({
    category: 'reserved_without_approved_claim',
    severity: 'critical',
    count: reservedWithoutApprovedIds.length,
    ids: reservedWithoutApprovedIds,
    remediationHint:
      'Inspect the affected report and activeClaimId; transition orphaned reserved reports back to claim_pending/active via admin recovery cancellation.'
  });

  findings.push({
    category: 'invalid_active_claim_ref',
    severity: 'critical',
    count: invalidActiveClaimIds.length,
    ids: invalidActiveClaimIds,
    remediationHint:
      'Unset dangling or mismatched activeClaimId references after confirming no pending handover relies on them.'
  });

  // 2. Approved claims without recovery records
  const approvedClaims = await ClaimModel.find({ status: 'approved' }).select('_id').lean();
  const approvedWithoutRecoveryIds: string[] = [];
  for (const claim of approvedClaims) {
    const recovery = await RecoveryRecordModel.findOne({ claimId: claim._id })
      .select('_id status')
      .lean();
    if (!recovery || recovery.status === 'cancelled') {
      approvedWithoutRecoveryIds.push(claim._id.toString());
    }
  }
  findings.push({
    category: 'approved_without_recovery',
    severity: 'critical',
    count: approvedWithoutRecoveryIds.length,
    ids: approvedWithoutRecoveryIds,
    remediationHint:
      'Create a replacement recovery record or reject/cancel the approved claim so report reservation state remains consistent.'
  });

  // 3. Completed recoveries with incomplete linked claim/reports
  const completedRecoveries = await RecoveryRecordModel.find({ status: 'completed' })
    .select('_id claimId foundReportId lostReportId')
    .lean();
  const incompleteRecoveryIds: string[] = [];
  for (const rec of completedRecoveries) {
    const [claim, foundReport, lostReport] = await Promise.all([
      ClaimModel.findById(rec.claimId).select('status').lean(),
      ReportModel.findById(rec.foundReportId).select('status').lean(),
      rec.lostReportId ? ReportModel.findById(rec.lostReportId).select('status').lean() : Promise.resolve(null)
    ]);
    if (
      !claim ||
      claim.status !== 'completed' ||
      !foundReport ||
      foundReport.status !== 'recovered' ||
      (rec.lostReportId && lostReport && ['active', 'claim_pending', 'reserved'].includes(lostReport.status))
    ) {
      incompleteRecoveryIds.push(rec._id.toString());
    }
  }
  findings.push({
    category: 'completed_recovery_incomplete_reports',
    severity: 'critical',
    count: incompleteRecoveryIds.length,
    ids: incompleteRecoveryIds,
    remediationHint:
      'Reconcile claim.status=completed and linked report.status=recovered inside a manual admin migration script.'
  });

  // 5. Orphaned private evidence records (report missing)
  const evidences = await PrivateEvidenceModel.find({}).select('_id reportId').lean();
  const reportIds = new Set(
    (await ReportModel.find({ _id: { $in: evidences.map((e) => e.reportId) } }).select('_id').lean()).map(
      (r) => r._id.toString()
    )
  );
  const orphanedEvidenceIds = evidences
    .filter((e) => !reportIds.has(e.reportId.toString()))
    .map((e) => e._id.toString());

  findings.push({
    category: 'orphaned_private_evidence',
    severity: 'warning',
    count: orphanedEvidenceIds.length,
    ids: orphanedEvidenceIds,
    remediationHint:
      'Verify whether the parent report was improperly hard-deleted; archive/purge orphaned PrivateEvidence only after audit confirmation.'
  });

  // 6a. Unattached UploadedFile DB records older than 24h
  const staleCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const staleUploads = await UploadedFileModel.find({
    attachedEntityId: { $exists: false },
    createdAt: { $lt: staleCutoff }
  })
    .select('_id fileId')
    .lean();
  findings.push({
    category: 'orphaned_upload_records',
    severity: 'warning',
    count: staleUploads.length,
    ids: staleUploads.map((u) => u.fileId),
    remediationHint:
      'Run the orphaned upload cleanup (>24h) action in the Admin Console after confirming no active upload sessions rely on those files.'
  });

  // 6b. Local disk files missing UploadedFile records (when using local storage driver)
  const unindexedFiles: string[] = [];
  if (env.STORAGE_DRIVER === 'local') {
    const knownFiles = new Set(
      (await UploadedFileModel.find({ driver: 'local' }).select('fileId').lean()).map((u) => u.fileId)
    );
    for (const vis of ['public', 'private'] as const) {
      const dir = path.resolve(env.UPLOAD_DIR, vis);
      try {
        const entries = await fs.readdir(dir);
        for (const name of entries) {
          if (name === '.gitkeep') continue;
          if (!knownFiles.has(name)) {
            unindexedFiles.push(`${vis}/${name}`);
          }
        }
      } catch {
        // Directory may not exist yet in clean environments
      }
    }
  }
  findings.push({
    category: 'orphaned_local_disk_files',
    severity: 'warning',
    count: unindexedFiles.length,
    ids: unindexedFiles,
    remediationHint:
      'Inspect unindexed files in UPLOAD_DIR before removing legacy test artifacts.'
  });

  // 7. Duplicate recovery records for the same claimId or active foundReportId
  const [dupByClaim, dupActiveByReport] = await Promise.all([
    RecoveryRecordModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: { $toString: '$claimId' }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } }
    ]),
    RecoveryRecordModel.aggregate<{ _id: string; count: number }>([
      { $match: { status: { $in: ['pending', 'completed'] } } },
      { $group: { _id: { $toString: '$foundReportId' }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } }
    ])
  ]);
  const duplicateIds = [
    ...dupByClaim.map((d) => `claim:${d._id}`),
    ...dupActiveByReport.map((d) => `foundReport:${d._id}`)
  ];
  findings.push({
    category: 'duplicate_recovery_records',
    severity: 'critical',
    count: duplicateIds.length,
    ids: duplicateIds,
    remediationHint:
      'Deduplicate conflicting RecoveryRecord documents and ensure partial unique indexes are built via syncIndexes().'
  });

  const totalIssues = findings.reduce((sum, f) => sum + f.count, 0);

  return {
    checkedAt: new Date().toISOString(),
    healthy: findings.filter((f) => f.severity === 'critical').every((f) => f.count === 0),
    totalIssues,
    findings
  };
}
