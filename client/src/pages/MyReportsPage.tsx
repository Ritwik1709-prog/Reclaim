import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ClipboardList, Edit3, Eye, FilePlus2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatCategoryLabel, formatDateTime, formatStatusLabel } from '../lib/constants';
import { reportService } from '../services/reportService';

export default function MyReportsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'mine'],
    queryFn: () => reportService.listMine(1, 30)
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => reportService.archive(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
      await queryClient.invalidateQueries({ queryKey: ['matches'] });
    }
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif text-3xl font-medium text-ink">My Reports</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Track, update, or archive the lost and found reports you have submitted.
            </p>
          </div>
          <div className="flex gap-2">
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

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : data && data.items.length > 0 ? (
          <div className="space-y-4">
            {data.items.map((report) => (
              <Card
                key={report.id}
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusBadgeTone(report.type)}>{report.type.toUpperCase()}</Badge>
                    <Badge tone={statusBadgeTone(report.status)}>
                      {formatStatusLabel(report.status)}
                    </Badge>
                    <span className="text-xs text-ink-subtle">
                      {formatCategoryLabel(report.category)}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-ink">{report.title}</h2>
                  <p className="text-xs text-ink-muted">
                    {report.locationZone} · {formatDateTime(report.incidentDate)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link to={`/reports/${report.id}`}>
                    <Button variant="outline" size="sm">
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                  </Link>
                  {!['reserved', 'recovered', 'removed'].includes(report.status) && (
                    <Link to={`/reports/${report.id}/edit`}>
                      <Button variant="outline" size="sm">
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </Link>
                  )}
                  {!['reserved', 'archived', 'removed'].includes(report.status) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-300 hover:bg-rose-950/60"
                      isLoading={archiveMutation.isPending}
                      onClick={() => archiveMutation.mutate(report.id)}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="No reports submitted yet"
            description="Submit a lost or found item report to start automated matching across campus."
          />
        )}
      </div>
    </AppLayout>
  );
}
