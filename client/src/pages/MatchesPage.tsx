import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, statusBadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Skeleton } from '../components/ui/Card';
import { AppLayout } from '../layouts/AppLayout';
import { formatStatusLabel } from '../lib/constants';
import { matchService } from '../services/matchService';

export default function MatchesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['matches'],
    queryFn: () => matchService.list(1, 30)
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">Intelligent Matches</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Deterministic weighted candidate pairings between your reports and opposite-type campus
            reports. A high match score assists discovery—it never replaces ownership verification.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : data && data.items.length > 0 ? (
          <div className="space-y-4">
            {data.items.map((match) => (
              <Card key={match.id} className="space-y-4">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusBadgeTone(match.label)}>
                        {match.score}% · {formatStatusLabel(match.label)} Match
                      </Badge>
                      <Badge tone="neutral">
                        Evidence Coverage: {match.evidenceCoverage}%
                      </Badge>
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-ink">
                      Lost: {match.lostReport.title} ↔ Found: {match.foundReport.title}
                    </h2>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {match.reasons.slice(0, 3).map((reason) => (
                        <li
                          key={reason}
                          className="rounded-md bg-surface-muted px-2.5 py-1 text-xs text-ink-muted"
                        >
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <Link to={`/matches/${match.id}`}>
                      <Button variant="primary" size="sm">
                        Inspect Breakdown
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Sparkles className="h-6 w-6" />}
            title="No candidate matches yet"
            description="When opposite-type reports share compatible attributes, RECLAIM ranks them here with full score explanations."
          />
        )}
      </div>
    </AppLayout>
  );
}
