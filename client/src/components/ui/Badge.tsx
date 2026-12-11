import type { ReactNode } from 'react';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'teal';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-ink-muted border-border',
  brand: 'bg-brand-50 text-brand-700 border-brand-600/30',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  warning: 'bg-amber-50 text-amber-900 border-amber-300',
  danger: 'bg-rose-50 text-rose-800 border-rose-300',
  teal: 'bg-teal-50 text-teal-800 border-teal-300'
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
