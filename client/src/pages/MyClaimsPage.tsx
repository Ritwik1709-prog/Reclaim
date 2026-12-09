import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderCheck, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime, formatStatusLabel } from '../lib/constants';
import { claimService } from '../services/claimService';

export default function MyClaimsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['claims', 'mine'],
    queryFn: () => claimService.listMine()
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => claimService.cancel(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['claims'] });
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
    }
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif text-3xl font-medium text-ink">My Ownership Claims</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Monitor claims you have submitted against found campus items.
            </p>
          </div>
          <Link to="/claims/incoming">
            <Button variant="outline" size="sm">
              View Incoming Claims on My Found Items
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <Skeleton className="h-36 w-full" />
        ) : data && data.items.length > 0 ? (
          <div className="space-y-4">
            {data.items.map((claim) => (
              <Card key={claim.id} className="space-y-3">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusBadgeTone(claim.status)}>
                        {formatStatusLabel(claim.status)}
                      </Badge>
                      <span className="text-xs text-ink-subtle">
                        Attempt #{claim.attemptNumber} · Submitted {formatDateTime(claim.createdAt)}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-ink">
                      {claim.foundReportTitle || `Found Report ${claim.foundReportId}`}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Finder: {claim.finderName || 'Verified Campus Member'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {claim.status === 'approved' && (
                      <Link to="/recovery">
                        <Button variant="secondary" size="sm">
                          <Shield className="h-3.5 w-3.5" />
                          View Handover Code
                        </Button>
                      </Link>
                    )}
                    {['submitted', 'under_review'].includes(claim.status) && (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(claim.id)}
                      >
                        Cancel Claim
                      </Button>
                    )}
                  </div>
                </div>

                {claim.reviewNote && (
                  <p className="rounded-md bg-surface-muted px-3 py-2 text-xs text-ink-muted">
                    <span className="font-semibold text-ink">Reviewer Note:</span>{' '}
                    {claim.reviewNote}
                  </p>
                )}
                {claim.disputeReason && (
                  <p className="rounded-md border border-rose-500/35 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                    <span className="font-semibold">Dispute Note:</span> {claim.disputeReason}
                  </p>
                )}
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<FolderCheck className="h-6 w-6" />}
            title="No submitted claims"
            description="Browse active found reports or check your potential matches to submit an ownership claim."
            action={
              <Link to="/explore">
                <Button variant="primary" size="sm">
                  Explore Found Items
                </Button>
              </Link>
            }
          />
        )}
      </div>
    </AppLayout>
  );
}
