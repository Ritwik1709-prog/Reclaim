import { apiRequest } from '../lib/apiClient';
import type { PaginatedResponse, Report, User } from '../types/api';

export interface AdminOverview {
  metrics: {
    totalUsers: number;
    suspendedUsers: number;
    activeReports: number;
    flaggedReports: number;
    recoveredItems: number;
    disputedClaims: number;
    pendingClaims: number;
  };
}

export interface AdminDisputeItem {
  id: string;
  foundReport: { _id: string; title: string; status: string };
  claimant: { _id: string; fullName: string; email?: string; guardId?: string };
  finder: { _id: string; fullName: string; email?: string; guardId?: string };
  status: string;
  automatedCheck: {
    totalPrompts: number;
    matchedPrompts: number;
    verificationRatio: number;
    inconsistencyFlags: string[];
  };
  disputeReason?: string;
  reviewNote?: string;
  attemptNumber: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor?: { _id: string; fullName: string; email: string; role: string };
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  outcome: 'success' | 'failure' | 'blocked';
  metadata: Record<string, unknown>;
  requestId?: string;
  createdAt: string;
}

export interface IntegrityFinding {
  category: string;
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

export interface OrphanCleanupResult {
  scanned: number;
  deleted: number;
  failed: number;
}

export const adminService = {
  async overview() {
    return apiRequest<AdminOverview>('/admin/overview');
  },
  async flaggedReports() {
    return apiRequest<{ items: Report[] }>('/admin/reports/flagged');
  },
  async moderateReport(
    id: string,
    payload: { action: 'clear_flag' | 'archive' | 'remove' | 'restore'; moderationNote: string }
  ) {
    return apiRequest<{ report: Report }>(`/admin/reports/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async disputes() {
    return apiRequest<{ items: AdminDisputeItem[] }>('/admin/disputes');
  },
  async resolveDispute(
    id: string,
    payload: {
      decision: 'under_review' | 'approved' | 'rejected';
      reviewNote: string;
      handoverInstructions?: string;
      collectionPoint?: string;
    }
  ) {
    return apiRequest<{ claim: unknown; recoveryId?: string }>(`/admin/disputes/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  async users(page = 1, limit = 25) {
    return apiRequest<PaginatedResponse<User>>(`/admin/users?page=${page}&limit=${limit}`);
  },
  async updateUserStatus(id: string, payload: { status: 'active' | 'suspended'; reason?: string }) {
    return apiRequest<{ id: string; status: string; suspensionReason?: string }>(
      `/admin/users/${id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload)
      }
    );
  },
  async revokeUserSessions(id: string) {
    return apiRequest<{ revokedCount: number }>(`/admin/users/${id}/revoke-sessions`, {
      method: 'POST'
    });
  },
  async getIntegrityAudit() {
    return apiRequest<IntegrityAuditReport>('/admin/integrity');
  },
  async cleanupOrphanedUploads() {
    return apiRequest<OrphanCleanupResult>('/admin/uploads/cleanup-orphans', {
      method: 'POST'
    });
  },
  async auditLogs(page = 1, limit = 30) {
    return apiRequest<PaginatedResponse<AuditLogEntry>>(
      `/admin/audit-logs?page=${page}&limit=${limit}`
    );
  }
};
