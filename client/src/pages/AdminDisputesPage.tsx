import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { AppLayout } from '../layouts/AppLayout';
import { formatStatusLabel } from '../lib/constants';
import { adminService } from '../services/adminService';

export default function AdminDisputesPage() {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'disputes'],
    queryFn: () => adminService.disputes()
  });

  const resolveMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      reviewNote
    }: {
      id: string;
      decision: 'under_review' | 'approved' | 'rejected';
      reviewNote: string;
    }) =>
      adminService.resolveDispute(id, {
        decision,
        reviewNote,
        collectionPoint: 'Campus Security & Admin Building',
        handoverInstructions:
          decision === 'approved'
            ? 'Collect item at Campus Security Desk with valid campus ID and confirmation code.'
            : undefined
      }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Unable to resolve dispute');
    }
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">
            Disputed &amp; Flagged Claims Review
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Arbitrate escalated ownership disputes and claims flagged for verification
            inconsistencies.
          </p>
        </div>

        {error && <Alert tone="error">{error}</Alert>}

        {isLoading ? (
          <Skeleton className="h-44 w-full" />
        ) : data && data.items.length > 0 ? (
          <div className="space-y-4">
            {data.items.map((item) => (
              <Card key={item.id} className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusBadgeTone(item.status)}>
                    {formatStatusLabel(item.status)}
                  </Badge>
                  <Badge tone="neutral">
                    Prompts Matched: {item.automatedCheck.matchedPrompts}/
                    {item.automatedCheck.totalPrompts}
                  </Badge>
                </div>

                <div>
                  <h2 className="text-base font-semibold text-ink">
                    {item.foundReport?.title || 'Found Item'}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Claimant: {item.claimant?.fullName} ({item.claimant?.email || item.claimant?.guardId || 'No email'}) · Finder:{' '}
                    {item.finder?.fullName}
                  </p>
                  {item.disputeReason && (
                    <p className="mt-2 rounded border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs text-rose-800">
                      <span className="font-semibold">Dispute Reason:</span> {item.disputeReason}
                    </p>
                  )}
                  {item.automatedCheck.inconsistencyFlags.length > 0 && (
                    <p className="mt-2 text-xs font-medium text-amber-800">
                      Flags: {item.automatedCheck.inconsistencyFlags.join(', ')}
                    </p>
                  )}
                </div>

                <div className="space-y-3 border-t border-border pt-3">
                  <Input
                    label="Resolution Note"
                    placeholder="Document evidence verification outcome..."
                    value={notes[item.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        resolveMutation.mutate({
                          id: item.id,
                          decision: 'approved',
                          reviewNote: notes[item.id] || 'Approved after campus security verification'
                        })
                      }
                    >
                      Approve &amp; Issue Code
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        resolveMutation.mutate({
                          id: item.id,
                          decision: 'rejected',
                          reviewNote: notes[item.id] || 'Rejected due to insufficient ownership proof'
                        })
                      }
                    >
                      Reject Claim
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ShieldAlert className="h-6 w-6" />}
            title="No active claim disputes"
            description="Escalated or inconsistent claims appear here for administrative review."
          />
        )}
      </div>
    </AppLayout>
  );
}
