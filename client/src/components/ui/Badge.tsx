import type { ReactNode } from 'react';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'teal';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-ink-muted border-border',
  brand: 'bg-brand-50 text-brand-700 border-brand-600/35',
  success: 'bg-emerald-950/85 text-emerald-200 border-emerald-500/35',
  warning: 'bg-amber-950/85 text-amber-200 border-amber-500/35',
  danger: 'bg-rose-950/85 text-rose-200 border-rose-500/40',
  teal: 'bg-teal-950/85 text-teal-200 border-teal-500/35'
};

export function Badge({
  tone = 'neutral',
  className = '',
  children
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function statusBadgeTone(status: string): Tone {
  switch (status) {
    case 'strong':
    case 'approved':
    case 'recovered':
    case 'completed':
      return 'success';
    case 'possible':
    case 'claim_pending':
    case 'under_review':
    case 'submitted':
    case 'reserved':
    case 'pending':
      return 'warning';
    case 'disputed':
    case 'rejected':
    case 'removed':
    case 'suspended':
    case 'expired':
      return 'danger';
    case 'active':
    case 'found':
      return 'teal';
    case 'lost':
      return 'brand';
    default:
      return 'neutral';
  }
}
