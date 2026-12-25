'use client';

import React from 'react';

const DEFAULT_SWATCHES = ['#1F3864', '#2F4DB0', '#111827', '#1F7A4D', '#7C2D12', '#6D28D9'];

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const conv = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

function contrastRatioOnWhite(hex: string): number {
  const lum = relativeLuminance(hex);
  return (1.0 + 0.05) / (lum + 0.05);
}

export interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  swatches?: string[];
  checkContrast?: boolean;
}

export function ColorPicker({
  label,
  value,
  onChange,
  swatches = DEFAULT_SWATCHES,
  checkContrast = true,
}: ColorPickerProps) {
  const ratio = contrastRatioOnWhite(value);
  const lowContrast = checkContrast && ratio < 4.5;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold text-[var(--text)]">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={`Select colour ${hex}`}
            onClick={() => onChange(hex)}
            className={`h-8 w-8 rounded-full cursor-pointer border-2 transition-transform ${
              value.toUpperCase() === hex.toUpperCase()
                ? 'border-[var(--accent)] scale-110'
                : 'border-white shadow-sm'
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
        <input
          type="text"
          aria-label={`${label} hex value`}
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            if (/^#[0-9A-Fa-f]{0,6}$/.test(v)) onChange(v);
          }}
          className="h-9 w-24 rounded-[8px] px-2.5 text-[13px] font-mono neu-inset text-[var(--text)]"
        />
      </div>
      {lowContrast && (
        <span className="text-[12px] font-medium text-[var(--warn)]">
          Low contrast on white paper ({ratio.toFixed(1)}:1). Aim for 4.5:1+ for readable text.
        </span>
      )}
    </div>
  );
}
