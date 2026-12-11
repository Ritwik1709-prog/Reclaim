import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink, KeyRound, MessageCircle, Phone, Shield } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime, formatStatusLabel } from '../lib/constants';
import { recoveryService } from '../services/recoveryService';

export default function RecoveryPage() {
  const queryClient = useQueryClient();
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['recoveries'],
    queryFn: () => recoveryService.list()
  });

  const confirmMutation = useMutation({
    mutationFn: ({ id, code }: { id: string; code: string }) => recoveryService.confirm(id, code),
    onSuccess: async () => {
      setConfirmError(null);
      setConfirmedSuccess('Handover confirmed! Item and claim marked as recovered.');
      await queryClient.invalidateQueries({ queryKey: ['recoveries'] });
      await queryClient.invalidateQueries({ queryKey: ['claims'] });
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => {
      setConfirmedSuccess(null);
      setConfirmError(err instanceof Error ? err.message : 'Code confirmation failed');
    }
  });

  const pending = data?.items.filter((r) => r.status === 'pending') ?? [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif text-3xl font-medium text-ink">Recovery &amp; Handover</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Complete authorized item returns using single-use expiring confirmation codes.
            </p>
          </div>
          <Link to="/recovery/history">
            <Button variant="outline" size="sm">
              View Recovery History
            </Button>
          </Link>
        </div>

        {confirmedSuccess && <Alert tone="success">{confirmedSuccess}</Alert>}
        {confirmError && <Alert tone="error">{confirmError}</Alert>}

        {isLoading ? (
          <Skeleton className="h-44 w-full" />
        ) : pending.length > 0 ? (
          <div className="space-y-4">
            {pending.map((rec) => (
              <Card key={rec.id} className="space-y-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusBadgeTone(rec.status)}>
                        {formatStatusLabel(rec.status)}
                      </Badge>
                      <Badge tone="neutral">
                        Role: {rec.viewerRole === 'claimant' ? 'Verified Owner' : 'Finder'}
                      </Badge>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold text-ink">
                      {rec.foundReportTitle || 'Approved Item Handover'}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Collection Point: {rec.collectionPoint || 'Campus Security Desk'} · Expires{' '}
                      {formatDateTime(rec.codeExpiresAt)}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-surface-muted/50 p-3 text-sm text-ink">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                    Handover Instructions
                  </p>
                  <p className="mt-1">{rec.handoverInstructions}</p>
                </div>

                {(rec.counterpartName || rec.counterpartPhone || rec.whatsappUrl) && (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-brand-600/30 bg-brand-50/70 p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                        Coordinate Meetup
                      </p>
                      <p className="text-sm font-medium text-ink">
                        {rec.viewerRole === 'claimant' ? 'Finder' : 'Verified Owner'}:{' '}
                        {rec.counterpartName || 'Verified Campus Member'}
                      </p>
                      <p className="flex items-center gap-1.5 text-sm text-ink-muted">
                        <Phone className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                        <span>{rec.counterpartPhone || 'Phone number not provided'}</span>
                      </p>
                    </div>
                    {rec.whatsappUrl && (
                      <a
                        href={rec.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        Message on WhatsApp
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                {rec.viewerRole === 'claimant' && rec.confirmationCode && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                    <div className="flex items-center gap-2 text-emerald-800">
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      <p className="text-xs font-semibold uppercase tracking-wider">
                        Your Single-Use Handover Confirmation Code
                      </p>
                    </div>
                    <p
                      data-testid="recovery-confirmation-code"
                      className="mt-2 font-mono text-2xl font-bold tracking-widest text-emerald-950"
                    >
                      {rec.confirmationCode}
                    </p>
                    <p className="mt-1 text-xs text-emerald-800">
                      Share this code only in person when receiving your item from{' '}
                      {rec.finderName || 'the finder'}.
                    </p>
                  </div>
                )}

                {rec.viewerRole === 'finder' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      confirmMutation.mutate({ id: rec.id, code: codes[rec.id] || '' });
                    }}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-surface-muted/50 p-4 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1">
                      <Input
                        label="Enter Claimant’s Confirmation Code"
                        required
                        placeholder="XXXX-XXXX"
                        value={codes[rec.id] ?? ''}
                        onChange={(e) =>
                          setCodes((prev) => ({ ...prev, [rec.id]: e.target.value }))
                        }
                        hint={`Attempts remaining: ${Math.max(0, rec.maxAttempts - rec.failedAttempts)}`}
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="secondary"
                      isLoading={confirmMutation.isPending}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm Handover
                    </Button>
                  </form>
                )}
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Shield className="h-6 w-6" />}
            title="No pending handovers"
            description="Once an ownership claim is approved, your active handover coordination and confirmation codes appear here."
          />
        )}
      </div>
    </AppLayout>
  );
}
