import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatDateTime, formatStatusLabel } from '../lib/constants';
import { matchService } from '../services/matchService';

export default function MatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['match', id],
    queryFn: () => matchService.getById(id!),
    enabled: Boolean(id)
  });

  const dismissMutation = useMutation({
    mutationFn: () => matchService.dismiss(id!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['matches'] });
      navigate('/matches');
    }
  });

  if (isLoading) {
    return (
      <AppLayout>
        <Skeleton className="h-64 w-full" />
      </AppLayout>
    );
  }

  if (isError || !data) {
    return (
      <AppLayout>
        <Alert tone="error">
          {error instanceof Error ? error.message : 'Unable to load match details.'}
        </Alert>
      </AppLayout>
    );
  }

  const { match } = data;
  const foundId = match.foundReport.id || match.foundReport._id || '';
  const lostId = match.lostReport.id || match.lostReport._id || '';

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusBadgeTone(match.label)}>
                {match.score}% · {formatStatusLabel(match.label)} Match
              </Badge>
              <Badge tone="neutral">Evidence Coverage: {match.evidenceCoverage}%</Badge>
              <span className="font-mono text-xs text-ink-subtle">
                Algorithm v{match.algorithmVersion}
              </span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-medium text-ink">
              Explainable Match Breakdown
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {match.viewerSide === 'lost_owner' &&
              ['active', 'claim_pending'].includes(match.foundReport.status) && (
                <Link to={`/claims/new/${foundId}?lostReportId=${lostId}&matchId=${match.id}`}>
                  <Button variant="primary">
                    <ShieldCheck className="h-4 w-4" />
                    Proceed to Ownership Verification
                  </Button>
                </Link>
              )}
            <Button
              variant="outline"
              isLoading={dismissMutation.isPending}
              onClick={() => dismissMutation.mutate()}
            >
              Not My Item (Dismiss)
            </Button>
          </div>
        </div>

        <Alert tone="info">
          This score is a bounded heuristic similarity indicator, not proof of ownership. Private
          verification evidence is excluded from matching explanations.
        </Alert>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <Badge tone="brand">LOST REPORT</Badge>
            <h2 className="mt-2 text-lg font-semibold text-ink">{match.lostReport.title}</h2>
            <p className="mt-1 text-sm text-ink-muted">{match.lostReport.description}</p>
            <dl className="mt-4 space-y-1 text-xs text-ink-muted">
              <div>
                <span className="font-medium text-ink">Zone:</span> {match.lostReport.locationZone} (
                {match.lostReport.locationDetail})
              </div>
              <div>
                <span className="font-medium text-ink">Colour:</span>{' '}
                {match.lostReport.primaryColor}
              </div>
              <div>
                <span className="font-medium text-ink">Brand/Model:</span>{' '}
                {match.lostReport.brand || '—'} {match.lostReport.modelName || ''}
              </div>
              <div>
                <span className="font-medium text-ink">Reported Lost:</span>{' '}
                {formatDateTime(match.lostReport.incidentDate)}
              </div>
            </dl>
          </Card>

          <Card>
            <Badge tone="teal">FOUND REPORT</Badge>
            <h2 className="mt-2 text-lg font-semibold text-ink">{match.foundReport.title}</h2>
            <p className="mt-1 text-sm text-ink-muted">{match.foundReport.description}</p>
            <dl className="mt-4 space-y-1 text-xs text-ink-muted">
              <div>
                <span className="font-medium text-ink">Zone:</span> {match.foundReport.locationZone}{' '}
                ({match.foundReport.locationDetail})
              </div>
              <div>
                <span className="font-medium text-ink">Colour:</span>{' '}
                {match.foundReport.primaryColor}
              </div>
              <div>
                <span className="font-medium text-ink">Brand/Model:</span>{' '}
                {match.foundReport.brand || '—'} {match.foundReport.modelName || ''}
              </div>
              <div>
                <span className="font-medium text-ink">Found:</span>{' '}
                {formatDateTime(match.foundReport.incidentDate)}
              </div>
            </dl>
          </Card>
        </div>

        <Card>
          <h2 className="text-base font-semibold text-ink">Dimension-by-Dimension Score</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-ink-subtle">
                <tr>
                  <th className="py-2 pr-4">Dimension</th>
                  <th className="py-2 pr-4">Weight</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Points</th>
                  <th className="py-2">Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {match.breakdown.map((dim) => (
                  <tr key={dim.dimension}>
                    <td className="py-2.5 pr-4 font-medium capitalize text-ink">
                      {dim.dimension === 'brandModel' ? 'Brand & Model' : dim.dimension}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-ink-muted">
                      {Math.round(dim.weight * 100)}%
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge
                        tone={
                          dim.status === 'matched'
                            ? 'success'
                            : dim.status === 'partial'
                              ? 'warning'
                              : dim.status === 'mismatch'
                                ? 'danger'
                                : 'neutral'
                        }
                      >
                        {dim.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-ink">
                      +{dim.weightedPoints.toFixed(1)}
                    </td>
                    <td className="py-2.5 text-xs text-ink-muted">{dim.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {(match.reasons.length > 0 || match.warnings.length > 0) && (
          <div className="grid gap-6 md:grid-cols-2">
            {match.reasons.length > 0 && (
              <Card>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Supporting Reasons
                </h3>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {match.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </Card>
            )}
            {match.warnings.length > 0 && (
              <Card>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                  <AlertTriangle className="h-4 w-4" />
                  Warnings &amp; Missing Data
                </h3>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {match.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
