'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  variant = 'secondary',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const base =
    'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-[10px] text-[14px] font-semibold select-none cursor-pointer transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none';

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] text-white shadow-[3px_3px_8px_var(--dark),-2px_-2px_6px_var(--light)] hover:bg-[var(--accent-hover)] hover:-translate-y-[1px] active:translate-y-0',
    secondary:
      'neu-raised-1 text-[var(--text)]',
    quiet:
      'bg-transparent text-[var(--text)] hover:bg-white/40 active:shadow-[var(--inset)]',
    danger:
      'bg-[var(--danger)] text-white shadow-[3px_3px_8px_var(--dark),-2px_-2px_6px_var(--light)] hover:brightness-95',
  };

  return (
    <button
      type="button"
      disabled={isDisabled}
      className={`${base} ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}
