import { useQuery } from '@tanstack/react-query';
import { Badge } from '../components/ui/Badge';
import { Card, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime } from '../lib/constants';
import { adminService } from '../services/adminService';

export default function AdminAuditPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => adminService.auditLogs(1, 50)
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">System Audit Logs</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Immutable chronological trail of authentication, report, claim, recovery, and
            moderation events.
          </p>
        </div>

        <Card className="overflow-x-auto">
          {isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border uppercase text-ink-subtle">
                <tr>
                  <th className="py-2 pr-4">Timestamp</th>
                  <th className="py-2 pr-4">Actor</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Entity</th>
                  <th className="py-2">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data?.items.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-ink-muted">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-ink">
                      {log.actor?.fullName || 'Anonymous / System'}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-ink">{log.action}</td>
                    <td className="py-2.5 pr-4 text-ink-muted">{log.entityType}</td>
                    <td className="py-2.5">
                      <Badge
                        tone={
                          log.outcome === 'success'
                            ? 'success'
                            : log.outcome === 'blocked'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {log.outcome}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
