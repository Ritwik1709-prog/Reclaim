import type { ClaimStatus, ReportStatus } from '../types/domain.js';
import { ConflictError } from '../utils/errors.js';

export const VALID_CLAIM_TRANSITIONS: Record<ClaimStatus, readonly ClaimStatus[]> = {
  submitted: ['under_review', 'approved', 'rejected', 'cancelled', 'disputed'],
  under_review: ['approved', 'rejected', 'cancelled', 'disputed'],
  disputed: ['under_review', 'approved', 'rejected'],
  approved: ['completed', 'disputed', 'rejected'],
  rejected: [],
  cancelled: [],
  completed: []
};

export const VALID_REPORT_TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  active: ['claim_pending', 'reserved', 'archived', 'removed'],
  claim_pending: ['active', 'reserved', 'archived', 'removed'],
  reserved: ['recovered', 'active', 'claim_pending', 'removed'],
  recovered: ['archived'],
  archived: ['active', 'removed'],
  removed: ['active']
};

export function assertClaimTransition(from: ClaimStatus, to: ClaimStatus): void {
  const allowed = VALID_CLAIM_TRANSITIONS[from];
  if (!allowed.includes(to)) {
    throw new ConflictError(
      `Invalid claim state transition from "${from}" to "${to}"`,
      'INVALID_CLAIM_TRANSITION'
    );
  }
}

export function assertReportTransition(from: ReportStatus, to: ReportStatus): void {
  const allowed = VALID_REPORT_TRANSITIONS[from];
  if (!allowed.includes(to)) {
    throw new ConflictError(
      `Invalid report state transition from "${from}" to "${to}"`,
      'INVALID_REPORT_TRANSITION'
    );
  }
}
