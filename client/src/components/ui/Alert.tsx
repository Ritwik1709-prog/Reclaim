import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';

type AlertTone = 'info' | 'success' | 'warning' | 'error';

const STYLES: Record<AlertTone, string> = {
  info: 'border-brand-600/30 bg-brand-50 text-ink',
  success: 'border-emerald-300 bg-emerald-50 text-emerald-950',
  warning: 'border-amber-300 bg-amber-50 text-amber-950',
  error: 'border-rose-300 bg-rose-50 text-rose-950'
};

const ICON_COLORS: Record<AlertTone, string> = {
  info: 'text-brand-700',
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  error: 'text-rose-700'
};

const ICONS: Record<AlertTone, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: ShieldAlert,
  error: AlertCircle
};

export function Alert({
  tone = 'info',
  title,
  children,
  className = ''
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const Icon = ICONS[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex gap-3 rounded-lg border px-4 py-3 text-sm ${STYLES[tone]} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLORS[tone]}`} aria-hidden="true" />
      <div className="space-y-1">
        {title && <p className="font-semibold text-ink">{title}</p>}
        <div className="text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
