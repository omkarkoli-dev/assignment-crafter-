export type Mode = 'worksheet' | 'guideline';

export type Run = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  sup?: boolean;
  sub?: boolean;
};

export type Source = {
  line: number;
  confidence: number;
};

export type BlockBase = {
  id: string;
  source?: Source;
  pageBreakBefore?: boolean;
  keepWithNext?: boolean;
  aiDraft?: boolean;
};

export type Cell = {
  paragraphs: Run[][];
  answerLines?: number;
  shaded?: boolean;
  colSpan?: number;
};

export type Label = {
  n: number;
  x: number; // 0 to 1
  y: number; // 0 to 1
  name: string;
  description?: string;
};

export type TextBlockType =
  | 'title'
  | 'subtitle'
  | 'sectionBar'
  | 'subHeading'
  | 'instruction'
  | 'paragraph';

export type BoxVariant = 'note' | 'letter' | 'prompt' | 'caution' | 'warning';

export type AnswerKind = 'lines' | 'blankBox' | 'drawing' | 'blanks' | 'mcq' | 'tickBox' | 'matchColumns';

export type Block = BlockBase &
  (
    | { type: TextBlockType; runs: Run[] }
    | { type: 'question'; label: string; runs: Run[]; marks?: number; children: Block[] }
    | { type: 'list'; ordered: boolean; items: { label?: string; runs: Run[]; level: 0 | 1 | 2 }[] }
    | { type: 'studentDetails'; fields: string[]; teamRows?: number }
    | { type: 'table'; widths: number[]; header: string[]; rows: Cell[][]; repeatHeader: boolean }
    | { type: 'box'; variant: BoxVariant; paragraphs: Run[][] }
    | {
        type: 'answer';
        kind: AnswerKind;
        lines?: number;
        heightMm?: number;
        prefix?: string;
        options?: string[];
        pairs?: { left: string; right: string }[];
      }
    | {
        type: 'image' | 'diagram';
        assetId: string;
        widthMm: number;
        caption?: string;
        labels?: Label[];
        mermaidSource?: string;
        practiceMode?: boolean;
      }
    | { type: 'pageBreak' }
  );

export type BlockType = Block['type'];

export type Zone = {
  text?: string;
  assetId?: string;
  bold?: boolean;
  color?: string;
  showPageNumber?: boolean;
};

export type Band = {
  left?: Zone;
  center?: Zone;
  right?: Zone;
  rule: boolean;
  skipFirstPage: boolean;
};

export interface Theme {
  id: string;
  name: string;
  page: {
    size: 'A4' | 'Letter';
    orientation: 'portrait' | 'landscape';
    marginsMm: { top: number; bottom: number; left: number; right: number };
  };
  font: {
    family: string;
    bodyPt: number;
    titlePt: number;
    headingPt: number;
    questionPt?: number;
    lineSpacing: number;
  };
  colors: {
    primary: string;
    tint: string;
    border: string;
    answerLine: string;
    text: string;
  };
  header: Band;
  footer: Band;
  pageNumber: {
    format: 'n' | 'Page n' | 'n / N' | 'roman';
    startAt: number;
  };
  watermark: {
    kind: 'none' | 'text' | 'image';
    text?: string;
    assetId?: string;
    widthPct: number;
    angle: number;
    opacity: number;
    skipFirstPage: boolean;
  };
  answerPitchMm: number;
}

export interface Asset {
  id: string;
  mimeType: string;
  width: number;
  height: number;
  dataUrl: string; // base64 data URL stored locally
  name?: string;
}

export interface AssignmentMeta {
  title: string;
  number?: string;
  subject?: string;
  module?: string;
  totalMarks?: number;
}

export interface AssignmentDoc {
  schemaVersion: 1;
  id: string;
  mode: Mode;
  meta: AssignmentMeta;
  theme: Theme;
  blocks: Block[];
  assets: Record<string, Asset>;
}

export type WarningSeverity = 'warn' | 'info' | 'error';

export type WarningCode =
  | 'DUPLICATE_QUESTION_NUMBER'
  | 'SKIPPED_QUESTION_NUMBER'
  | 'UNFINISHED_SENTENCE'
  | 'EMPTY_QUESTION'
  | 'DUPLICATE_TABLE_ROW'
  | 'MARKS_MISMATCH'
  | 'CONFLICTING_DURATION'
  | 'TABLE_OVERFLOW'
  | 'NEARLY_BLANK_PAGE'
  | 'LOW_CONFIDENCE_BLOCK';

export interface WarningItem {
  id: string;
  code: WarningCode;
  severity: WarningSeverity;
  message: string;
  blockId?: string;
  fixable?: boolean;
  fixLabel?: string;
  dismissed?: boolean;
}

export interface ProjectRecord {
  id: string;
  doc: AssignmentDoc;
  createdAt: number;
  updatedAt: number;
}

export interface TemplateRecord {
  id: string;
  name: string;
  description: string;
  doc: AssignmentDoc;
  createdAt: number;
}

export interface SnapshotRecord {
  seq?: number;
  projectId: string;
  doc: AssignmentDoc;
  createdAt: number;
}
