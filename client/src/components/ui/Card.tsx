import type { ReactNode } from 'react';

export function Card({
  className = '',
  children
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`card-surface p-5 ${className}`}>{children}</div>;
}

export function Skeleton({ className = 'h-6 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-surface-muted ${className}`} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-muted/60 px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 rounded-full border border-border bg-white p-3 text-brand-700 shadow-sm">
          {icon}
        </div>
      )}
      <h3 className="font-display text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
