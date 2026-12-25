'use client';

import React from 'react';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  children: React.ReactNode;
}

export function IconButton({
  label,
  active = false,
  children,
  className = '',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] cursor-pointer transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${
        active
          ? 'neu-inset text-[var(--accent)]'
          : 'neu-raised-1 text-[var(--text)]'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
