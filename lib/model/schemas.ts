import { z } from 'zod';
import type { Block } from './types';

export const ModeSchema = z.enum(['worksheet', 'guideline']);

export const RunSchema = z.object({
  text: z.string(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  sup: z.boolean().optional(),
  sub: z.boolean().optional(),
});

export const SourceSchema = z.object({
  line: z.number().int().nonnegative(),
  confidence: z.number().min(0).max(1),
});

export const CellSchema = z.object({
  paragraphs: z.array(z.array(RunSchema)),
  answerLines: z.number().int().nonnegative().optional(),
  shaded: z.boolean().optional(),
  colSpan: z.number().int().positive().optional(),
});

export const LabelSchema = z.object({
  n: z.number().int().positive(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  name: z.string(),
  description: z.string().optional(),
});

const BlockBaseFields = {
  id: z.string().min(1),
  source: SourceSchema.optional(),
  pageBreakBefore: z.boolean().optional(),
  keepWithNext: z.boolean().optional(),
  aiDraft: z.boolean().optional(),
};

export const BlockSchema: z.ZodType<Block> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({
      ...BlockBaseFields,
      type: z.enum(['title', 'subtitle', 'sectionBar', 'subHeading', 'instruction', 'paragraph']),
      runs: z.array(RunSchema),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('question'),
      label: z.string(),
      runs: z.array(RunSchema),
      marks: z.number().nonnegative().optional(),
      children: z.array(BlockSchema),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('list'),
      ordered: z.boolean(),
      items: z.array(
        z.object({
          label: z.string().optional(),
          runs: z.array(RunSchema),
          level: z.union([z.literal(0), z.literal(1), z.literal(2)]),
        })
      ),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('studentDetails'),
      fields: z.array(z.string()),
      teamRows: z.number().int().positive().optional(),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('table'),
      widths: z.array(z.number().positive()),
      header: z.array(z.string()),
      rows: z.array(z.array(CellSchema)),
      repeatHeader: z.boolean(),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('box'),
      variant: z.enum(['note', 'letter', 'prompt', 'caution', 'warning']),
      paragraphs: z.array(z.array(RunSchema)),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('answer'),
      kind: z.enum(['lines', 'blankBox', 'drawing', 'blanks', 'mcq', 'tickBox', 'matchColumns']),
      lines: z.number().int().positive().optional(),
      heightMm: z.number().positive().optional(),
      prefix: z.string().optional(),
      options: z.array(z.string()).optional(),
      pairs: z.array(z.object({ left: z.string(), right: z.string() })).optional(),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.enum(['image', 'diagram']),
      assetId: z.string(),
      widthMm: z.number().positive(),
      caption: z.string().optional(),
      labels: z.array(LabelSchema).optional(),
      mermaidSource: z.string().optional(),
      practiceMode: z.boolean().optional(),
    }),
    z.object({
      ...BlockBaseFields,
      type: z.literal('pageBreak'),
    }),
  ])
);

export const ZoneSchema = z.object({
  text: z.string().optional(),
  assetId: z.string().optional(),
  bold: z.boolean().optional(),
  color: z.string().optional(),
  showPageNumber: z.boolean().optional(),
});

export const BandSchema = z.object({
  left: ZoneSchema.optional(),
  center: ZoneSchema.optional(),
  right: ZoneSchema.optional(),
  rule: z.boolean(),
  skipFirstPage: z.boolean(),
});

export const ThemeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  page: z.object({
    size: z.enum(['A4', 'Letter']),
    orientation: z.enum(['portrait', 'landscape']),
    marginsMm: z.object({
      top: z.number().min(5).max(60),
      bottom: z.number().min(5).max(60),
      left: z.number().min(5).max(60),
      right: z.number().min(5).max(60),
    }),
  }),
  font: z.object({
    family: z.string().min(1),
    bodyPt: z.number().min(7).max(24),
    titlePt: z.number().min(10).max(36),
    headingPt: z.number().min(8).max(28),
    questionPt: z.number().min(8).max(24).optional(),
    lineSpacing: z.number().min(1).max(2.5),
  }),
  colors: z.object({
    primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    tint: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    border: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    answerLine: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    text: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
  header: BandSchema,
  footer: BandSchema,
  pageNumber: z.object({
    format: z.enum(['n', 'Page n', 'n / N', 'roman']),
    startAt: z.number().int().min(0),
  }),
  watermark: z.object({
    kind: z.enum(['none', 'text', 'image']),
    text: z.string().optional(),
    assetId: z.string().optional(),
    widthPct: z.number().min(10).max(100),
    angle: z.number().min(-90).max(90),
    opacity: z.number().min(0.02).max(0.6),
    skipFirstPage: z.boolean(),
  }),
  answerPitchMm: z.number().min(4).max(20),
});

export const AssetSchema = z.object({
  id: z.string().min(1),
  mimeType: z.string().min(1),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
  dataUrl: z.string(),
  name: z.string().optional(),
});

export const AssignmentMetaSchema = z.object({
  title: z.string(),
  number: z.string().optional(),
  subject: z.string().optional(),
  module: z.string().optional(),
  totalMarks: z.number().nonnegative().optional(),
});

export const AssignmentDocSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  mode: ModeSchema,
  meta: AssignmentMetaSchema,
  theme: ThemeSchema,
  blocks: z.array(BlockSchema),
  assets: z.record(z.string(), AssetSchema),
});

export const ProjectFileSchema = z.object({
  format: z.literal('assigncraft-project'),
  exportedAt: z.string(),
  doc: AssignmentDocSchema,
});
