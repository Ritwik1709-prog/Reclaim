import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Inbox, ShieldAlert, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PrivateEvidencePreview } from '../components/PrivateEvidencePreview';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Textarea } from '../components/ui/Textarea';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime, formatStatusLabel } from '../lib/constants';
import { claimService } from '../services/claimService';
import type { ClaimRecord } from '../types/api';

export default function IncomingClaimsPage() {
  const queryClient = useQueryClient();
  const [selectedClaim, setSelectedClaim] = useState<ClaimRecord | null>(null);
  const [decision, setDecision] = useState<'approved' | 'rejected' | 'disputed'>('approved');
  const [reviewNote, setReviewNote] = useState('');
  const [collectionPoint, setCollectionPoint] = useState('Campus Security Desk');
  const [handoverInstructions, setHandoverInstructions] = useState(
    'Meet at Campus Security Desk with student/staff ID and confirm the single-use handover code.'
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['claims', 'incoming'],
    queryFn: () => claimService.listIncoming()
  });

  const reviewMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      decision: 'approved' | 'rejected' | 'disputed';
      reviewNote?: string;
      disputeReason?: string;
      handoverInstructions?: string;
      collectionPoint?: string;
    }) =>
      claimService.review(payload.id, {
        decision: payload.decision,
        reviewNote: payload.reviewNote,
        disputeReason: payload.disputeReason,
        handoverInstructions: payload.handoverInstructions,
        collectionPoint: payload.collectionPoint
      }),
    onSuccess: async () => {
      setSelectedClaim(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['claims'] });
      await queryClient.invalidateQueries({ queryKey: ['recoveries'] });
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to process claim review');
    }
  });

  function openReviewModal(claim: ClaimRecord, nextDecision: 'approved' | 'rejected' | 'disputed') {
    setSelectedClaim(claim);
    setDecision(nextDecision);
    setReviewNote('');
    setActionError(null);
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif text-3xl font-medium text-ink">
              Incoming Claims on Found Items
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Review automated verification checks and encrypted supporting evidence before approving
              any handover.
            </p>
          </div>
          <Link to="/claims">
            <Button variant="outline" size="sm">
              View My Submitted Claims
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : data && data.items.length > 0 ? (
          <div className="space-y-4">
            {data.items.map((claim) => {
              const check = claim.automatedCheck;
              const isActionable = ['submitted', 'under_review', 'disputed'].includes(claim.status);

              return (
                <Card key={claim.id} className="space-y-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={statusBadgeTone(claim.status)}>
                          {formatStatusLabel(claim.status)}
                        </Badge>
                        {check && (
                          <Badge
                            tone={
                              check.verificationRatio >= 1
                                ? 'success'
                                : check.verificationRatio > 0
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            Confidential Prompts: {check.matchedPrompts}/{check.totalPrompts} matched
                          </Badge>
                        )}
                      </div>
                      <h2 className="mt-2 text-base font-semibold text-ink">
                        {claim.foundReportTitle || `Found Report ${claim.foundReportId}`}
                      </h2>
                      <p className="text-xs text-ink-muted">
                        Claimant: {claim.claimantName || 'Campus User'} · Attempt #{claim.attemptNumber} ·{' '}
                        {formatDateTime(claim.createdAt)}
                      </p>
                    </div>

                    {isActionable && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openReviewModal(claim, 'approved')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openReviewModal(claim, 'disputed')}
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Dispute
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => openReviewModal(claim, 'rejected')}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>

                  {check && check.inconsistencyFlags.length > 0 && (
                    <Alert tone="warning" title="Verification Flags">
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {check.inconsistencyFlags.join(', ')}
                      </span>
                    </Alert>
                  )}

                  {claim.promptEvaluationSummary && claim.promptEvaluationSummary.length > 0 && (
                    <div className="rounded-lg border border-border bg-surface-muted/50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                        Challenge Question Results
                      </p>
                      <ul className="mt-2 space-y-2 text-xs">
                        {claim.promptEvaluationSummary.map((p) => (
                          <li key={p.promptId} className="space-y-1 border-b border-border/50 pb-2 last:border-b-0 last:pb-0">
                            <div className="flex items-center justify-between gap-4">
                              <span className="font-medium text-ink">{p.question}</span>
                              <Badge
                                tone={
                                  !p.matched
                                    ? 'danger'
                                    : p.matchType === 'fuzzy'
                                      ? 'warning'
                                      : 'success'
                                }
                              >
                                {p.matched
                                  ? p.matchType === 'semantic'
                                    ? 'Semantic Match'
                                    : p.matchType === 'fuzzy'
                                      ? 'Fuzzy Match'
                                      : 'Matched'
                                  : 'Mismatch'}
                              </Badge>
                            </div>
                            {p.submittedAnswer && (
                              <p className="text-ink-muted">
                                Claimant answered:{' '}
                                <span className="font-medium text-ink">“{p.submittedAnswer}”</span>
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {claim.supportingEvidence && (
                    <div className="rounded-lg border border-border bg-surface-muted/60 p-3">
                      <p className="text-xs font-semibold text-ink-subtle">
                        Claimant Supporting Evidence
                      </p>
                      <p className="mt-1 text-sm text-ink">{claim.supportingEvidence}</p>
                    </div>
                  )}

                  {claim.privateAttachment && (
                    <PrivateEvidencePreview
                      fileId={claim.privateAttachment.fileId}
                      mimeType={claim.privateAttachment.mimeType}
                      sizeBytes={claim.privateAttachment.sizeBytes}
                      label="Claimant Private Attachment"
                      modalTitle="Claimant Supporting Evidence Image"
                    />
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title="No incoming claims"
            description="When someone claims one of your found items, their verification summary and evidence appear here."
          />
        )}
      </div>

      <Modal
        open={Boolean(selectedClaim)}
        onClose={() => setSelectedClaim(null)}
        title={
          decision === 'approved'
            ? 'Approve Ownership Claim'
            : decision === 'disputed'
              ? 'Escalate Claim as Disputed'
              : 'Reject Ownership Claim'
        }
        description={selectedClaim?.foundReportTitle}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!selectedClaim) return;
            reviewMutation.mutate({
              id: selectedClaim.id,
              decision,
              reviewNote: reviewNote || undefined,
              disputeReason: decision === 'disputed' ? reviewNote : undefined,
              handoverInstructions: decision === 'approved' ? handoverInstructions : undefined,
              collectionPoint: decision === 'approved' ? collectionPoint : undefined
            });
          }}
          className="space-y-4"
        >
          {actionError && <Alert tone="error">{actionError}</Alert>}

          {decision === 'approved' && (
            <>
              <Input
                label="Collection Point"
                required
                value={collectionPoint}
                onChange={(e) => setCollectionPoint(e.target.value)}
              />
              <Textarea
                label="Safe Handover Instructions"
                required
                minLength={5}
                value={handoverInstructions}
                onChange={(e) => setHandoverInstructions(e.target.value)}
              />
            </>
          )}

          <Textarea
            label={decision === 'disputed' ? 'Dispute Reason for Admin' : 'Review Note'}
            required={decision !== 'approved'}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Record brief justification for audit trail..."
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSelectedClaim(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={decision === 'rejected' ? 'danger' : 'primary'}
              isLoading={reviewMutation.isPending}
            >
              Confirm {formatStatusLabel(decision)}
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
