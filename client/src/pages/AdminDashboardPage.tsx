import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, History, ShieldAlert, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { adminService } from '../services/adminService';

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();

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
              <p className="mt-2 font-display text-3xl font-bold text-amber-300">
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
              <p className="mt-2 font-display text-3xl font-bold text-rose-300">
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
              <p className="mt-2 font-display text-3xl font-bold text-emerald-300">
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

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <Users className="h-4 w-4 text-brand-700" />
              Registered Campus Accounts ({metrics?.totalUsers ?? 0})
            </h2>
          </div>

          <div className="mt-4 overflow-x-auto">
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
                    <td className="py-2.5 pr-4 text-xs text-ink-muted">{u.email}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={u.role === 'admin' ? 'brand' : 'neutral'}>{u.role}</Badge>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={statusBadgeTone(u.status)}>{u.status}</Badge>
                    </td>
                    <td className="py-2.5">
                      {u.role !== 'admin' && (
                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={toggleUserMutation.isPending}
                          onClick={() =>
                            toggleUserMutation.mutate({
                              id: u.id,
                              status: u.status === 'active' ? 'suspended' : 'active'
                            })
                          }
                        >
                          {u.status === 'active' ? 'Suspend' : 'Restore'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
