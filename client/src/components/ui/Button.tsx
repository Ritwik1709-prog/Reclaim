import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white font-semibold hover:bg-brand-700 border-transparent shadow-none',
  secondary:
    'bg-[#353839] text-white font-semibold hover:bg-[#232526] border-transparent shadow-none',
  outline:
    'bg-white text-ink border-border hover:border-brand-600 hover:bg-brand-50/50',
  ghost:
    'bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink border-transparent',
  danger:
    'bg-rose-600 text-white border-rose-600 hover:bg-rose-700 shadow-sm'
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-base gap-2'
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const radiusClass = /\brounded-/.test(className) ? '' : 'rounded-lg';
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center border font-medium transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.98] focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${radiusClass} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
