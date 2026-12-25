'use client';

import React, { useId } from 'react';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helpText?: string;
  errorText?: string;
}

export function TextField({
  label,
  helpText,
  errorText,
  className = '',
  id,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className="text-[13px] font-semibold text-[var(--text)]">
        {label}
      </label>
      <input
        id={inputId}
        className={`h-[44px] w-full rounded-[10px] px-3.5 text-[16px] text-[var(--text)] placeholder:text-[var(--muted)] neu-inset ${
          errorText ? 'border-[var(--danger)]' : ''
        }`}
        aria-invalid={Boolean(errorText)}
        {...rest}
      />
      {errorText ? (
        <span className="text-[12px] font-medium text-[var(--danger)]">{errorText}</span>
      ) : helpText ? (
        <span className="text-[12px] text-[var(--muted)]">{helpText}</span>
      ) : null}
    </div>
  );
}
