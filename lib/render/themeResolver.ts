import type { Theme } from '../model/types';

export const MM_TO_PT = 72 / 25.4;
export const MM_TO_TWIPS = 1440 / 25.4;
export const PT_TO_TWIPS = 20;
export const PT_TO_HALF_PT = 2;

export function mmToPt(mm: number): number {
  return Math.round(mm * MM_TO_PT * 100) / 100;
}

export function mmToTwips(mm: number): number {
  return Math.round(mm * MM_TO_TWIPS);
}

export function hexNoHash(hex: string): string {
  return hex.replace(/^#/, '').toUpperCase();
}

export function toRoman(num: number): string {
  if (num <= 0) return String(num);
  const numerals: [number, string][] = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [val, sym] of numerals) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function formatPageNumber(
  current: number,
  total: number,
  format: Theme['pageNumber']['format'],
  startAt: number
): string {
  const n = current + (startAt - 1);
  const N = total + (startAt - 1);
  switch (format) {
    case 'Page n':
      return `Page ${n}`;
    case 'n / N':
      return `${n} / ${N}`;
    case 'roman':
      return toRoman(n);
    case 'n':
    default:
      return String(n);
  }
}

export interface ResolvedTheme {
  theme: Theme;
  pageWidthMm: number;
  pageHeightMm: number;
  pageWidthTwips: number;
  pageHeightTwips: number;
  pageWidthPt: number;
  pageHeightPt: number;
  marginsTwips: { top: number; bottom: number; left: number; right: number; header: number; footer: number };
  marginsPt: [number, number, number, number]; // [left, top, right, bottom] for pdfmake
  usableWidthMm: number;
  usableWidthTwips: number;
  usableWidthPt: number;
  answerPitchTwips: number;
  answerPitchPt: number;
  questionPt: number;
}

/**
 * Single source of truth for page metrics consumed by both DOCX and PDF builders.
 */
export function resolveTheme(theme: Theme): ResolvedTheme {
  const baseW = theme.page.size === 'A4' ? 210 : 215.9;
  const baseH = theme.page.size === 'A4' ? 297 : 279.4;

  const pageWidthMm = theme.page.orientation === 'portrait' ? baseW : baseH;
  const pageHeightMm = theme.page.orientation === 'portrait' ? baseH : baseW;

  const pageWidthTwips =
    theme.page.size === 'A4' && theme.page.orientation === 'portrait'
      ? 11906
      : mmToTwips(pageWidthMm);
  const pageHeightTwips =
    theme.page.size === 'A4' && theme.page.orientation === 'portrait'
      ? 16838
      : mmToTwips(pageHeightMm);

  const m = theme.page.marginsMm;
  const marginsTwips = {
    top: mmToTwips(m.top),
    bottom: mmToTwips(m.bottom),
    left: mmToTwips(m.left),
    right: mmToTwips(m.right),
    header: 576,
    footer: 500,
  };

  const usableWidthMm = Math.max(40, pageWidthMm - m.left - m.right);
  const usableWidthTwips = Math.max(2000, pageWidthTwips - marginsTwips.left - marginsTwips.right);
  const usableWidthPt = mmToPt(usableWidthMm);

  return {
    theme,
    pageWidthMm,
    pageHeightMm,
    pageWidthTwips,
    pageHeightTwips,
    pageWidthPt: mmToPt(pageWidthMm),
    pageHeightPt: mmToPt(pageHeightMm),
    marginsTwips,
    marginsPt: [mmToPt(m.left), mmToPt(m.top), mmToPt(m.right), mmToPt(m.bottom)],
    usableWidthMm,
    usableWidthTwips,
    usableWidthPt,
    answerPitchTwips: Math.round(theme.answerPitchMm * MM_TO_TWIPS),
    answerPitchPt: mmToPt(theme.answerPitchMm),
    questionPt: theme.font.questionPt ?? theme.font.bodyPt + 0.5,
  };
}
