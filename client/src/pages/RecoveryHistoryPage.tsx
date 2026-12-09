import { useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime, formatStatusLabel } from '../lib/constants';
import { recoveryService } from '../services/recoveryService';

export default function RecoveryHistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['recoveries'],
    queryFn: () => recoveryService.list()
  });

  const completed = data?.items.filter((r) => r.status !== 'pending') ?? [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">Recovery History</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Auditable record of your completed and closed campus item recoveries.
          </p>
        </div>

        {isLoading ? (
          <Skeleton className="h-36 w-full" />
        ) : completed.length > 0 ? (
          <div className="space-y-3">
            {completed.map((rec) => (
              <Card
                key={rec.id}
                className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={statusBadgeTone(rec.status)}>
                      {formatStatusLabel(rec.status)}
                    </Badge>
                    <span className="text-xs text-ink-subtle">
                      Role: {rec.viewerRole === 'claimant' ? 'Owner' : 'Finder'}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-ink">
                    {rec.foundReportTitle || 'Recovered Item'}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Collection point: {rec.collectionPoint || 'Campus Security Desk'} ·{' '}
                    {rec.completedAt
                      ? `Completed ${formatDateTime(rec.completedAt)}`
                      : `Created ${formatDateTime(rec.createdAt)}`}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="No completed recoveries yet"
            description="Completed handovers are permanently logged here for your records."
          />
        )}
      </div>
    </AppLayout>
  );
}
