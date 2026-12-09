import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ClipboardList,
  FilePlus2,
  FolderCheck,
  Shield,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime, formatStatusLabel } from '../lib/constants';
import { claimService } from '../services/claimService';
import { matchService } from '../services/matchService';
import { notificationService } from '../services/notificationService';
import { recoveryService } from '../services/recoveryService';
import { reportService } from '../services/reportService';

export default function DashboardPage() {
  const { user } = useAuth();

  const reportsQuery = useQuery({
    queryKey: ['reports', 'mine', 1],
    queryFn: () => reportService.listMine(1, 5)
  });

  const matchesQuery = useQuery({
    queryKey: ['matches', 1],
    queryFn: () => matchService.list(1, 5)
  });

  const myClaimsQuery = useQuery({
    queryKey: ['claims', 'mine'],
    queryFn: () => claimService.listMine()
  });

  const incomingClaimsQuery = useQuery({
    queryKey: ['claims', 'incoming'],
    queryFn: () => claimService.listIncoming()
  });

  const recoveriesQuery = useQuery({
    queryKey: ['recoveries'],
    queryFn: () => recoveryService.list()
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 1, false],
    queryFn: () => notificationService.list(1, 5, false)
  });

  const isLoading =
    reportsQuery.isLoading ||
    matchesQuery.isLoading ||
    myClaimsQuery.isLoading ||
    incomingClaimsQuery.isLoading ||
    recoveriesQuery.isLoading;

  const activeRecoveries =
    recoveriesQuery.data?.items.filter((r) => r.status === 'pending').length ?? 0;

  return (
    <AppLayout>
      <div className="space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-700">
              Personal Workspace
            </p>
            <h1 className="mt-1 font-serif text-3xl font-medium text-ink">
              Welcome back, {user?.fullName}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Manage your lost &amp; found reports, review intelligent matches, and coordinate
              verified handovers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/reports/lost/new">
              <Button variant="primary" size="sm">
                <FilePlus2 className="h-4 w-4" />
                Report Lost
              </Button>
            </Link>
            <Link to="/reports/found/new">
              <Button variant="secondary" size="sm">
                <FilePlus2 className="h-4 w-4" />
                Report Found
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-medium uppercase tracking-wider">My Reports</span>
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
            </div>
            {isLoading ? (
              <Skeleton className="mt-3 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {reportsQuery.data?.pagination.total ?? 0}
              </p>
            )}
            <Link to="/my-reports" className="mt-3 inline-block text-xs font-medium text-brand-700 hover:underline">
              View all reports →
            </Link>
          </Card>

          <Card>
            <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-medium uppercase tracking-wider">Active Matches</span>
              <Sparkles className="h-4 w-4 text-brand-700" aria-hidden="true" />
            </div>
            {isLoading ? (
              <Skeleton className="mt-3 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {matchesQuery.data?.pagination.total ?? 0}
              </p>
            )}
            <Link to="/matches" className="mt-3 inline-block text-xs font-medium text-brand-700 hover:underline">
              Inspect match scores →
            </Link>
          </Card>

          <Card>
              <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-medium uppercase tracking-wider">Claims Activity</span>
              <FolderCheck className="h-4 w-4 text-brand-700" aria-hidden="true" />
            </div>
            {isLoading ? (
              <Skeleton className="mt-3 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-ink">
                {(myClaimsQuery.data?.items.length ?? 0) +
                  (incomingClaimsQuery.data?.items.length ?? 0)}
              </p>
            )}
            <div className="mt-3 flex gap-3 text-xs font-medium text-brand-700">
              <Link to="/claims" className="hover:underline">
                Mine ({myClaimsQuery.data?.items.length ?? 0})
              </Link>
              <Link to="/claims/incoming" className="hover:underline">
                Incoming ({incomingClaimsQuery.data?.items.length ?? 0})
              </Link>
            </div>
          </Card>

          <Card>
              <div className="flex items-center justify-between text-ink-muted">
              <span className="text-xs font-medium uppercase tracking-wider">Pending Handovers</span>
              <Shield className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            </div>
            {isLoading ? (
              <Skeleton className="mt-3 h-8 w-16" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-ink">{activeRecoveries}</p>
            )}
            <Link to="/recovery" className="mt-3 inline-block text-xs font-medium text-brand-700 hover:underline">
              Open handover desk →
            </Link>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Top Potential Matches</h2>
              <Link to="/matches" className="text-xs font-medium text-brand-700 hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {matchesQuery.data?.items.length ? (
                matchesQuery.data.items.slice(0, 4).map((m) => (
                  <Link
                    key={m.id}
                    to={`/matches/${m.id}`}
                    className="flex items-center justify-between rounded-lg border border-border p-3 transition hover:bg-surface-muted/50 focus-ring"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-medium text-ink">
                        {m.lostReport.title} ↔ {m.foundReport.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Coverage {m.evidenceCoverage}% · {m.reasons[0] || 'Attribute similarity'}
                      </p>
                    </div>
                    <Badge tone={statusBadgeTone(m.label)}>
                      {m.score}% {formatStatusLabel(m.label)}
                    </Badge>
                  </Link>
                ))
              ) : (
                <p className="py-4 text-sm text-ink-muted">
                  No matches generated yet. Submit a lost or found report to trigger automatic
                  evaluation.
                </p>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <Bell className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Recent Notifications
              </h2>
              <Link
                to="/notifications"
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                All notifications
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {notificationsQuery.data?.items.length ? (
                notificationsQuery.data.items.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-lg border p-3 ${
                      n.isRead
                        ? 'border-border bg-surface-muted/40'
                        : 'border-cinema-gold/40 bg-brand-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-ink">{n.title}</p>
                      {!n.isRead && <Badge tone="brand">New</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">{n.message}</p>
                    <p className="mt-1 text-[11px] text-ink-subtle">
                      {formatDateTime(n.createdAt)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="py-4 text-sm text-ink-muted">No notifications yet.</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
