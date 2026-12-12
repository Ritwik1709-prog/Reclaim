import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Database,
  Flag,
  History,
  KeyRound,
  ShieldAlert,
  Trash2,
  Users
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime } from '../lib/constants';
import { adminService, type IntegrityAuditReport } from '../services/adminService';

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const [sessionFeedback, setSessionFeedback] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [integrityReport, setIntegrityReport] = useState<IntegrityAuditReport | null>(null);
  const [integrityError, setIntegrityError] = useState<string | null>(null);
  const [cleanupFeedback, setCleanupFeedback] = useState<string | null>(null);
  const [cleanupError, setCleanupError] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminService.overview()
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminService.users(1, 20)
  });

  const toggleUserMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' }) =>
      adminService.updateUserStatus(id, {
        status,
        reason: status === 'suspended' ? 'Suspended by campus administration' : undefined
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
    }
  });

  const revokeSessionsMutation = useMutation({
    mutationFn: ({ id }: { id: string; fullName: string }) =>
      adminService.revokeUserSessions(id),
    onSuccess: (data, variables) => {
      setSessionError(null);
      setSessionFeedback(
        `Revoked ${data.revokedCount} active session${data.revokedCount === 1 ? '' : 's'} for ${variables.fullName}.`
      );
    },
    onError: (err) => {
      setSessionFeedback(null);
      setSessionError(err instanceof Error ? err.message : 'Unable to revoke user sessions');
    }
  });

  const integrityAuditMutation = useMutation({
    mutationFn: () => adminService.getIntegrityAudit(),
    onSuccess: (report) => {
      setIntegrityError(null);
      setIntegrityReport(report);
    },
    onError: (err) => {
      setIntegrityError(err instanceof Error ? err.message : 'Unable to run integrity audit');
    }
  });

  const orphanCleanupMutation = useMutation({
    mutationFn: () => adminService.cleanupOrphanedUploads(),
    onSuccess: (res) => {
      setCleanupError(null);
      setCleanupFeedback(
        `Orphan upload cleanup completed: scanned ${res.scanned}, deleted ${res.deleted}, failed ${res.failed}.`
      );
      if (integrityReport) {
        integrityAuditMutation.mutate();
      }
    },
    onError: (err) => {
      setCleanupFeedback(null);
      setCleanupError(
        err instanceof Error ? err.message : 'Unable to clean up orphaned uploads'
      );
    }
  });

  const metrics = overviewQuery.data?.metrics;

  return (
    <AppLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">
            Campus Administration Console
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Oversee flagged reports, disputed ownership claims, account standing, and audit logs.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-medium uppercase text-ink-subtle">Active Reports</p>
            {overviewQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {metrics?.activeReports ?? 0}
              </p>
            )}
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase text-ink-subtle">Flagged Listings</p>
            {overviewQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-amber-700">
                {metrics?.flaggedReports ?? 0}
              </p>
            )}
            <Link
              to="/admin/moderation"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              <Flag className="h-3.5 w-3.5" /> Open moderation →
            </Link>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase text-ink-subtle">Disputed Claims</p>
            {overviewQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-rose-700">
                {metrics?.disputedClaims ?? 0}
              </p>
            )}
            <Link
              to="/admin/disputes"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              <ShieldAlert className="h-3.5 w-3.5" /> Review disputes →
            </Link>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase text-ink-subtle">Completed Recoveries</p>
            {overviewQuery.isLoading ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-emerald-700">
                {metrics?.recoveredItems ?? 0}
              </p>
            )}
            <Link
              to="/admin/audit"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              <History className="h-3.5 w-3.5" /> Audit trail →
            </Link>
          </Card>
        </div>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <Users className="h-4 w-4 text-brand-700" />
              Registered Campus Accounts ({metrics?.totalUsers ?? 0})
            </h2>
          </div>

          {sessionFeedback && <Alert tone="success">{sessionFeedback}</Alert>}
          {sessionError && <Alert tone="error">{sessionError}</Alert>}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-ink-subtle">
                <tr>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {usersQuery.data?.items.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-medium text-ink">{u.fullName}</td>
                    <td className="py-2.5 pr-4 text-xs text-ink-muted">
                      {u.email || (u.guardId ? `Guard ID: ${u.guardId}` : '—')}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={u.role === 'admin' ? 'brand' : 'neutral'}>{u.role}</Badge>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={statusBadgeTone(u.status)}>{u.status}</Badge>
                    </td>
                    <td className="py-2.5">
                      {u.role !== 'admin' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            isLoading={
                              toggleUserMutation.isPending &&
                              toggleUserMutation.variables?.id === u.id
                            }
                            onClick={() =>
                              toggleUserMutation.mutate({
                                id: u.id,
                                status: u.status === 'active' ? 'suspended' : 'active'
                              })
                            }
                          >
                            {u.status === 'active' ? 'Suspend' : 'Restore'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            isLoading={
                              revokeSessionsMutation.isPending &&
                              revokeSessionsMutation.variables?.id === u.id
                            }
                            onClick={() =>
                              revokeSessionsMutation.mutate({
                                id: u.id,
                                fullName: u.fullName
                              })
                            }
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            Revoke Sessions
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <Database className="h-4 w-4 text-brand-700" aria-hidden="true" />
                System Integrity &amp; Storage Health
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Inspect MongoDB cross-collection consistency and purge unattached uploads older than
                24 hours.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={integrityAuditMutation.isPending}
                onClick={() => integrityAuditMutation.mutate()}
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                Run Integrity Audit
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={orphanCleanupMutation.isPending}
                onClick={() => orphanCleanupMutation.mutate()}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clean Up Orphaned Uploads (&gt;24h)
              </Button>
            </div>
          </div>

          {cleanupFeedback && <Alert tone="success">{cleanupFeedback}</Alert>}
          {cleanupError && <Alert tone="error">{cleanupError}</Alert>}
          {integrityError && <Alert tone="error">{integrityError}</Alert>}

          {integrityReport && (
            <div className="space-y-3 rounded-lg border border-border bg-surface-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={integrityReport.healthy ? 'success' : 'danger'}>
                    {integrityReport.healthy ? 'Healthy' : 'Critical Issues Detected'}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    Total findings: {integrityReport.totalIssues}
                  </span>
                </div>
                <span className="text-xs text-ink-subtle">
                  Checked {formatDateTime(integrityReport.checkedAt)}
                </span>
              </div>

              {integrityReport.findings.filter((f) => f.count > 0).length === 0 ? (
                <Alert tone="success">
                  All {integrityReport.findings.length} database integrity and storage checks passed
                  with 0 anomalies.
                </Alert>
              ) : (
                <ul className="space-y-2.5">
                  {integrityReport.findings
                    .filter((f) => f.count > 0)
                    .map((finding) => (
                      <li
                        key={finding.category}
                        className="rounded-lg border border-border bg-surface-elevated p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-ink">
                            {finding.category}
                          </span>
                          <div className="flex items-center gap-2">
                            <Badge tone={finding.severity === 'critical' ? 'danger' : 'warning'}>
                              {finding.severity}
                            </Badge>
                            <span className="font-semibold text-ink">{finding.count} issue(s)</span>
                          </div>
                        </div>
                        <p className="mt-1.5 text-ink-muted">{finding.remediationHint}</p>
                        {finding.ids.length > 0 && (
                          <p className="mt-1 font-mono text-[11px] text-ink-subtle">
                            Affected IDs: {finding.ids.slice(0, 5).join(', ')}
                            {finding.ids.length > 5 ? ` (+${finding.ids.length - 5} more)` : ''}
                          </p>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
