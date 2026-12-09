import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { AppLayout } from '../layouts/AppLayout';
import { formatStatusLabel } from '../lib/constants';
import { adminService } from '../services/adminService';

export default function AdminModerationPage() {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'flagged-reports'],
    queryFn: () => adminService.flaggedReports()
  });

  const moderateMutation = useMutation({
    mutationFn: ({
      id,
      action,
      moderationNote
    }: {
      id: string;
      action: 'clear_flag' | 'archive' | 'remove' | 'restore';
      moderationNote: string;
    }) => adminService.moderateReport(id, { action, moderationNote }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Moderation action failed');
    }
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">Report Moderation Queue</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Review listings flagged by campus members for sensitive content or policy violations.
          </p>
        </div>

        {error && <Alert tone="error">{error}</Alert>}

        {isLoading ? (
          <Skeleton className="h-44 w-full" />
        ) : data && data.items.length > 0 ? (
          <div className="space-y-4">
            {data.items.map((report) => (
              <Card key={report.id} className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusBadgeTone(report.type)}>{report.type.toUpperCase()}</Badge>
                  <Badge tone={statusBadgeTone(report.status)}>
                    {formatStatusLabel(report.status)}
                  </Badge>
                  {report.flaggedForReview && <Badge tone="danger">Flagged</Badge>}
                </div>

                <div>
                  <h2 className="text-base font-semibold text-ink">{report.title}</h2>
                  <p className="mt-1 text-sm text-ink-muted">{report.description}</p>
                  {report.flagReason && (
                    <p className="mt-2 rounded border border-amber-500/35 bg-amber-950/60 px-3 py-1.5 text-xs text-amber-200">
                      <span className="font-semibold">Flag Reason:</span> {report.flagReason}
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-border pt-3">
                  <Input
                    label="Moderation Note"
                    placeholder="Enter administrative rationale..."
                    value={notes[report.id] ?? ''}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [report.id]: e.target.value }))
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        moderateMutation.mutate({
                          id: report.id,
                          action: 'clear_flag',
                          moderationNote: notes[report.id] || 'Cleared after admin inspection'
                        })
                      }
                    >
                      Clear Flag
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        moderateMutation.mutate({
                          id: report.id,
                          action: 'archive',
                          moderationNote: notes[report.id] || 'Archived by campus administration'
                        })
                      }
                    >
                      Archive
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        moderateMutation.mutate({
                          id: report.id,
                          action: 'remove',
                          moderationNote: notes[report.id] || 'Removed for policy violation'
                        })
                      }
                    >
                      Remove Listing
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Flag className="h-6 w-6" />}
            title="Moderation queue is clear"
            description="No reports are currently flagged for administrative review."
          />
        )}
      </div>
    </AppLayout>
  );
}
