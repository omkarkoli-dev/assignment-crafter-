import type { Theme } from './types';

/**
 * Default theme from spec: Classic Academic
 * Margins: 1300, 1150, 1080, 1080 twips -> 22.9, 20.3, 19.05, 19.05 mm
 */
export const CLASSIC_ACADEMIC_THEME: Theme = {
  id: 'classic-academic',
  name: 'Classic Academic',
  page: {
    size: 'A4',
    orientation: 'portrait',
    marginsMm: {
      top: 22.9,
      bottom: 20.3,
      left: 19.05,
      right: 19.05,
    },
  },
  font: {
    family: 'Times New Roman',
    bodyPt: 10,
    titlePt: 14,
    headingPt: 11,
    questionPt: 10.5,
    lineSpacing: 1.2,
  },
  colors: {
    primary: '#1F3864',
    tint: '#E8EDF5',
    border: '#808080',
    answerLine: '#BFBFBF',
    text: '#1E293B',
  },
  header: {
    center: { text: 'Course Name / Subject', bold: true, color: '#1F3864' },
    rule: true,
    skipFirstPage: false,
  },
  footer: {
    left: { text: 'Institution / College Name', color: '#475569' },
    right: { showPageNumber: true, color: '#1F3864' },
    rule: true,
    skipFirstPage: false,
  },
  pageNumber: {
    format: 'n',
    startAt: 1,
  },
  watermark: {
    kind: 'none',
    text: 'DRAFT',
    widthPct: 55,
    angle: -35,
    opacity: 0.12,
    skipFirstPage: false,
  },
  answerPitchMm: 8,
};

export const MODERN_MINIMAL_THEME: Theme = {
  ...structuredClone(CLASSIC_ACADEMIC_THEME),
  id: 'modern-minimal',
  name: 'Modern Minimal',
  font: {
    family: 'Helvetica',
    bodyPt: 10.5,
    titlePt: 15,
    headingPt: 11.5,
    questionPt: 10.5,
    lineSpacing: 1.25,
  },
  colors: {
    primary: '#2F4DB0',
    tint: '#F1F5F9',
    border: '#94A3B8',
    answerLine: '#CBD5E1',
    text: '#0F172A',
  },
};

export const EXAM_PAPER_THEME: Theme = {
  ...structuredClone(CLASSIC_ACADEMIC_THEME),
  id: 'exam-paper',
  name: 'Exam Paper',
  font: {
    family: 'Times New Roman',
    bodyPt: 11,
    titlePt: 14,
    headingPt: 11.5,
    questionPt: 11,
    lineSpacing: 1.25,
  },
  colors: {
    primary: '#111827',
    tint: '#F3F4F6',
    border: '#4B5563',
    answerLine: '#9CA3AF',
    text: '#111827',
  },
  pageNumber: {
    format: 'Page n',
    startAt: 1,
  },
};

export const WARM_PRINT_THEME: Theme = {
  ...structuredClone(CLASSIC_ACADEMIC_THEME),
  id: 'warm-print',
  name: 'Warm Print',
  colors: {
    primary: '#7C2D12',
    tint: '#FEF3C7',
    border: '#92400E',
    answerLine: '#D6D3D1',
    text: '#1C1917',
  },
  pageNumber: {
    format: 'n / N',
    startAt: 1,
  },
};

export const BUILTIN_THEMES: Theme[] = [
  CLASSIC_ACADEMIC_THEME,
  MODERN_MINIMAL_THEME,
  EXAM_PAPER_THEME,
  WARM_PRINT_THEME,
];
