import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Flag, Lock, MapPin, ShieldCheck, Tag } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { PrivateEvidencePreview } from '../components/PrivateEvidencePreview';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Textarea } from '../components/ui/Textarea';
import { PublicLayout } from '../layouts/PublicLayout';
import { resolvePublicAssetUrl } from '../lib/apiClient';
import { formatCategoryLabel, formatDateTime, formatStatusLabel } from '../lib/constants';
import { reportService } from '../services/reportService';

export default function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagSuccess, setFlagSuccess] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['report', id],
    queryFn: () => reportService.getDetail(id!),
    enabled: Boolean(id)
  });

  const archiveMutation = useMutation({
    mutationFn: () => reportService.archive(id!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
      navigate('/my-reports');
    }
  });

  const flagMutation = useMutation({
    mutationFn: (reason: string) => reportService.flag(id!, reason),
    onSuccess: () => {
      setFlagModalOpen(false);
      setFlagReason('');
      setFlagSuccess(true);
    }
  });

  if (isLoading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-10">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PublicLayout>
    );
  }

  if (isError || !data) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-12">
          <Alert tone="error" title="Report unavailable">
            {error instanceof Error ? error.message : 'Unable to load this report.'}
          </Alert>
          <div className="mt-4">
            <Link to="/explore">
              <Button variant="outline">Back to Explore</Button>
            </Link>
          </div>
        </div>
      </PublicLayout>
    );
  }

  const { report, privateEvidence } = data;
  const isOwner = user?.id === report.reporterId;
  const canClaim =
    report.type === 'found' &&
    ['active', 'claim_pending'].includes(report.status) &&
    !isOwner;
  const imgUrl = resolvePublicAssetUrl(report.publicImage?.url);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-4 text-xs text-ink-muted">
          <Link to="/explore" className="hover:underline">
            Explore
          </Link>{' '}
          / <span>{report.title}</span>
        </div>

        {flagSuccess && (
          <Alert tone="success" className="mb-6">
            This report has been flagged for campus administration review.
          </Alert>
        )}

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="overflow-hidden p-0">
              {imgUrl && (
                <img
                  src={imgUrl}
                  alt={report.title}
                  className="max-h-96 w-full border-b border-border object-cover"
                />
              )}
              <div className="p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusBadgeTone(report.type)}>{report.type.toUpperCase()}</Badge>
                  <Badge tone={statusBadgeTone(report.status)}>
                    {formatStatusLabel(report.status)}
                  </Badge>
                  <Badge tone="neutral">{formatCategoryLabel(report.category)}</Badge>
                </div>

                <h1 className="mt-4 font-serif text-3xl font-medium text-ink">{report.title}</h1>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                  {report.description}
                </p>

                <dl className="mt-6 grid gap-4 border-t border-border pt-6 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-ink-subtle">Primary Colour</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {report.primaryColor}
                      {report.secondaryColor ? ` / ${report.secondaryColor}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-ink-subtle">Brand &amp; Model</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {report.brand || report.modelName
                        ? `${report.brand ?? ''} ${report.modelName ?? ''}`.trim()
                        : 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-xs font-medium text-ink-subtle">
                      <MapPin className="h-3.5 w-3.5" /> Campus Zone &amp; Spot
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {report.locationZone} — {report.locationDetail}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-xs font-medium text-ink-subtle">
                      <Calendar className="h-3.5 w-3.5" /> Reported Incident Time
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {formatDateTime(report.incidentDate)}
                    </dd>
                  </div>
                  {report.custodyLocation && (
                    <div className="sm:col-span-2">
                      <dt className="flex items-center gap-1 text-xs font-medium text-ink-subtle">
                        <Tag className="h-3.5 w-3.5" /> Current Custody
                      </dt>
                      <dd className="mt-0.5 font-medium text-ink">{report.custodyLocation}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </Card>

            {privateEvidence && (
              <Card className="border-emerald-300 bg-emerald-50/60">
                <div className="flex items-center gap-2 text-emerald-800">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <h2 className="text-sm font-semibold">
                    Owner &amp; Admin Private Verification Details
                  </h2>
                </div>
                {privateEvidence.confidentialNotes && (
                  <p className="mt-3 text-sm text-ink">{privateEvidence.confidentialNotes}</p>
                )}
                {privateEvidence.verificationPrompts.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                      Confidential Verification Questions (expected answers are HMAC-hashed)
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
                      {privateEvidence.verificationPrompts.map((p) => (
                        <li key={p.promptId}>{p.question}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {privateEvidence.privateImage && (
                  <div className="mt-4">
                    <PrivateEvidencePreview
                      fileId={privateEvidence.privateImage.fileId}
                      mimeType={privateEvidence.privateImage.mimeType}
                      sizeBytes={privateEvidence.privateImage.sizeBytes}
                      label="Finder Private Verification Photo"
                      modalTitle="Owner & Admin Private Verification Photo"
                    />
                  </div>
                )}
              </Card>
            )}
          </div>

          <div className="space-y-4">
            <Card>
              <h2 className="text-base font-semibold text-ink">Actions</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Reported by {report.reporterName || 'Verified Campus Member'}
              </p>

              <div className="mt-4 space-y-2.5">
                {canClaim && (
                  <Link to={user ? `/claims/new/${report.id}` : '/login'} className="block">
                    <Button variant="primary" className="w-full">
                      <ShieldCheck className="h-4 w-4" />
                      {user ? 'Submit Ownership Claim' : 'Sign In to Claim Item'}
                    </Button>
                  </Link>
                )}

                {isOwner && (
                  <>
                    {!['reserved', 'recovered', 'removed'].includes(report.status) && (
                      <Link to={`/reports/${report.id}/edit`} className="block">
                        <Button variant="outline" className="w-full">
                          Edit Report
                        </Button>
                      </Link>
                    )}
                    {report.status !== 'reserved' && report.status !== 'archived' && (
                      <Button
                        variant="outline"
                        className="w-full border-rose-300 text-rose-700 hover:bg-rose-50"
                        isLoading={archiveMutation.isPending}
                        onClick={() => archiveMutation.mutate()}
                      >
                        Archive Report
                      </Button>
                    )}
                  </>
                )}

                {user && !isOwner && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-ink-muted"
                    onClick={() => setFlagModalOpen(true)}
                  >
                    <Flag className="h-4 w-4" />
                    Flag listing for admin review
                  </Button>
                )}
              </div>

              {report.type === 'found' && (report.verificationQuestionCount ?? 0) > 0 && (
                <div className="mt-5 rounded-lg border border-border bg-surface-muted/60 p-3 text-xs text-ink-muted">
                  <p className="font-semibold text-ink">Ownership Verification Required</p>
                  <p className="mt-1">
                    Claimants must answer {report.verificationQuestionCount} confidential
                    verification question(s) and supply supporting proof.
                  </p>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      <Modal
        open={flagModalOpen}
        onClose={() => setFlagModalOpen(false)}
        title="Flag Report for Administration Review"
        description="Provide a brief reason if this listing contains inappropriate content or sensitive personal documents."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            flagMutation.mutate(flagReason);
          }}
          className="space-y-4"
        >
          <Textarea
            label="Reason for flagging"
            required
            minLength={5}
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="Describe why campus administration should review this listing..."
          />
          {flagMutation.isError && (
            <Alert tone="error">
              {flagMutation.error instanceof Error
                ? flagMutation.error.message
                : 'Could not flag report'}
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFlagModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={flagMutation.isPending}>
              Submit Flag
            </Button>
          </div>
        </form>
      </Modal>
    </PublicLayout>
  );
}
