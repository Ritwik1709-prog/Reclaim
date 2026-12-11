import { Calendar, MapPin, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolvePublicAssetUrl } from '../lib/apiClient';
import { formatCategoryLabel, formatDateTime, formatStatusLabel } from '../lib/constants';
import type { Report } from '../types/api';
import { Badge, statusBadgeTone } from './ui/Badge';

export function ReportCard({ report }: { report: Report }) {
  const imgUrl = resolvePublicAssetUrl(report.publicImage?.url);
  return (
    <article className="card-surface flex flex-col justify-between overflow-hidden transition-all hover:border-brand-600/45 hover:shadow-[0_10px_28px_rgba(4,180,136,0.08)]">
      <div>
        <div className="relative h-44 w-full border-b border-border bg-surface-muted">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={report.title}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[radial-gradient(ellipse_at_top,rgba(4,180,136,0.10),transparent_70%)] text-ink-subtle">
              <Tag className="h-6 w-6 text-brand-600" aria-hidden="true" />
              <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-ink-muted">
                {formatCategoryLabel(report.category)}
              </span>
            </div>
          )}
          <div className="absolute left-3 top-3 flex gap-1.5">
            <Badge tone={statusBadgeTone(report.type)}>{report.type.toUpperCase()}</Badge>
            <Badge tone={statusBadgeTone(report.status)}>{formatStatusLabel(report.status)}</Badge>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
            <span>{formatCategoryLabel(report.category)}</span>
            <span className="text-ink-muted">{report.primaryColor}</span>
          </div>
          <h3 className="mt-1.5 line-clamp-1 font-display text-lg font-semibold text-ink">
            <Link to={`/reports/${report.id}`} className="rounded hover:text-brand-700 focus-ring">
              {report.title}
            </Link>
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm text-ink-muted">{report.description}</p>

          <dl className="mt-3.5 space-y-1.5 text-xs text-ink-muted">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              <dt className="sr-only">Location</dt>
              <dd className="truncate">{report.locationZone}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              <dt className="sr-only">Date</dt>
              <dd>{formatDateTime(report.incidentDate)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="border-t border-border bg-surface-muted/45 px-4 py-2.5">
        <Link
          to={`/reports/${report.id}`}
          className="rounded text-xs font-semibold tracking-wide text-brand-700 hover:text-ink focus-ring"
        >
          View details &amp; verification →
        </Link>
      </div>
    </article>
  );
}
