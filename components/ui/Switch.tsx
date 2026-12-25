'use client';

import React from 'react';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled = false }: SwitchProps) {
  return (
    <label className="flex items-center justify-between gap-3 cursor-pointer select-none min-h-[44px]">
      <span className="flex flex-col">
        <span className="text-[14px] font-medium text-[var(--text)]">{label}</span>
        {description && <span className="text-[12px] text-[var(--muted)]">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[30px] w-[52px] shrink-0 items-center rounded-full p-1 transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
          checked
            ? 'bg-[var(--accent)] shadow-[inset_2px_2px_5px_rgba(0,0,0,0.25)]'
            : 'neu-inset'
        }`}
      >
        <span
          className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-md transition-transform duration-150 ${
            checked ? 'translate-x-[22px]' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}
