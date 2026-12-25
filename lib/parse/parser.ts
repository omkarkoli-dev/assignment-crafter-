import { CLASSIC_ACADEMIC_THEME } from '../model/defaultTheme';
import type { AssignmentDoc, Block, Cell, Mode, Theme, WarningItem } from '../model/types';
import { normaliseText } from './normalise';
import { classifyLine, computeAnswerLines, extractMarks, parseInlineRuns } from './rules';
import { blockToPlainText, runSmartWarnings } from './warnings';

export interface ParseResult {
  doc: AssignmentDoc;
  warnings: WarningItem[];
  stats: {
    sourceLines: number;
    blockCount: number;
    lowConfidenceCount: number;
    integrityPassed: boolean;
  };
}

function makeId(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseTableCells(line: string): string[] {
  if (line.includes('\t')) {
    return line.split('\t').map((c) => c.trim());
  }
  const stripped = line.replace(/^\||\|$/g, '');
  return stripped.split('|').map((c) => c.trim());
}

function isMarkdownDividerRow(cells: string[]): boolean {
  return cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseStudentFields(line: string): string[] {
  const parts = line
    .split(/\s{2,}|\t|\|/)
    .map((p) => p.replace(/_{2,}/g, '').replace(/:\s*$/, '').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [line.trim()];
}

/**
 * Core rule-based parser (runs 100% offline in the browser).
 * Guarantees every non-blank source line appears in the resulting document in order.
 */
export function parseRawAssignment(
  rawText: string,
  options?: {
    id?: string;
    mode?: Mode;
    theme?: Theme;
  }
): ParseResult {
  const id = options?.id ?? `proj-${Date.now()}`;
  const mode: Mode = options?.mode ?? 'worksheet';
  const theme: Theme = options?.theme ? structuredClone(options.theme) : structuredClone(CLASSIC_ACADEMIC_THEME);

  const lines = normaliseText(rawText);
  const blocks: Block[] = [];
  let title = 'Untitled Assignment';
  let number: string | undefined;
  let totalMarks: number | undefined;

  let i = 0;
  let blockSeq = 1;

  while (i < lines.length) {
    const current = lines[i]!;
    const next = lines[i + 1];
    const cls = classifyLine(current.trimmed, i, next?.trimmed);
    const source = { line: current.lineNumber, confidence: cls.confidence };

    // Extract document-level total marks if mentioned on a standalone line
    if (/^(?:total|max\.?)\s*marks?\s*[:=-]\s*\d+/i.test(current.trimmed)) {
      const m = extractMarks(current.trimmed);
      if (m !== undefined) totalMarks = m;
    }

    // Group consecutive table rows
    if (cls.kind === 'tableRow') {
      const rawRows: string[][] = [];
      const startLine = current.lineNumber;
      while (i < lines.length) {
        const cand = lines[i]!;
        const cCls = classifyLine(cand.trimmed, i, lines[i + 1]?.trimmed);
        if (cCls.kind !== 'tableRow') break;
        const cells = parseTableCells(cand.trimmed);
        if (!isMarkdownDividerRow(cells)) {
          rawRows.push(cells);
        }
        i += 1;
      }
      if (rawRows.length > 0) {
        const colCount = Math.max(...rawRows.map((r) => r.length), 1);
        const header = rawRows[0]!.concat(Array(Math.max(0, colCount - rawRows[0]!.length)).fill(''));
        const bodyRows: Cell[][] = rawRows.slice(1).map((r) =>
          Array.from({ length: colCount }, (_, colIdx) => ({
            paragraphs: [parseInlineRuns(r[colIdx] ?? '')],
          }))
        );
        const widths = Array.from({ length: colCount }, () => Math.floor(100 / colCount));
        blocks.push({
          id: makeId('tbl', blockSeq++),
          type: 'table',
          widths,
          header,
          rows: bodyRows,
          repeatHeader: true,
          source: { line: startLine, confidence: 0.92 },
        });
      }
      continue;
    }

    // Group consecutive list items
    if (cls.kind === 'listItem') {
      const ordered = Boolean(cls.ordered);
      const startLine = current.lineNumber;
      const items: { label?: string; runs: ReturnType<typeof parseInlineRuns>; level: 0 | 1 | 2 }[] = [];
      while (i < lines.length) {
        const cand = lines[i]!;
        const cCls = classifyLine(cand.trimmed, i, lines[i + 1]?.trimmed);
        if (cCls.kind !== 'listItem' || Boolean(cCls.ordered) !== ordered) break;
        const stripped = cand.trimmed
          .replace(/^(\d+[.)]|[a-z][.)]|\([a-z0-9ivx]+\)|[•●▪◦\-*–])\s+/i, '');
        const level: 0 | 1 | 2 = cand.indent >= 4 ? 2 : cand.indent >= 2 ? 1 : 0;
        items.push({
          label: cCls.label,
          runs: parseInlineRuns(stripped),
          level,
        });
        i += 1;
      }
      blocks.push({
        id: makeId('lst', blockSeq++),
        type: 'list',
        ordered,
        items,
        source: { line: startLine, confidence: 0.9 },
      });
      continue;
    }

    // Group consecutive letter / email lines into a letter box
    if (cls.kind === 'letterLine') {
      const startLine = current.lineNumber;
      const paragraphs: ReturnType<typeof parseInlineRuns>[] = [];
      while (i < lines.length) {
        const cand = lines[i]!;
        const cCls = classifyLine(cand.trimmed, i, lines[i + 1]?.trimmed);
        if (cCls.kind !== 'letterLine') break;
        paragraphs.push(parseInlineRuns(cand.trimmed));
        i += 1;
      }
      blocks.push({
        id: makeId('box', blockSeq++),
        type: 'box',
        variant: 'letter',
        paragraphs,
        source: { line: startLine, confidence: 0.85 },
      });
      continue;
    }

    // Pure underscore blank line -> answer lines in worksheet mode (or fill-in blank)
    if (cls.kind === 'blankLine') {
      if (mode === 'worksheet') {
        blocks.push({
          id: makeId('ans', blockSeq++),
          type: 'answer',
          kind: 'lines',
          lines: 2,
          source,
        });
      } else {
        blocks.push({
          id: makeId('p', blockSeq++),
          type: 'paragraph',
          runs: [{ text: current.trimmed }],
          source,
        });
      }
      i += 1;
      continue;
    }

    // Student details
    if (cls.kind === 'studentDetails') {
      blocks.push({
        id: makeId('stu', blockSeq++),
        type: 'studentDetails',
        fields: parseStudentFields(current.trimmed),
        source,
      });
      i += 1;
      continue;
    }

    // Question block
    if (cls.kind === 'question') {
      const label = cls.label ?? `Q.${blockSeq}`;
      const body = current.trimmed
        .replace(/^(Q\.?\s*\d+[a-z]?|Question\s+\d+|Exercise\s+\d+|Problem\s+\d+)\s*[:.)\-]?\s*/i, '');
      const children: Block[] = [];

      if (mode === 'worksheet') {
        const answerLines = computeAnswerLines(body);
        children.push({
          id: makeId('ans', blockSeq++),
          type: 'answer',
          kind: 'lines',
          lines: answerLines,
        });
      }

      blocks.push({
        id: makeId('q', blockSeq++),
        type: 'question',
        label,
        runs: parseInlineRuns(body),
        marks: cls.marks,
        children,
        source,
      });
      i += 1;
      continue;
    }

    // Callout box (Note:, Situation:, Caution:, Warning:)
    if (cls.kind === 'instruction' && cls.boxVariant) {
      blocks.push({
        id: makeId('box', blockSeq++),
        type: 'box',
        variant: cls.boxVariant,
        paragraphs: [parseInlineRuns(current.trimmed)],
        source,
      });
      i += 1;
      continue;
    }

    // Standard text block (title, subtitle, sectionBar, subHeading, instruction, paragraph)
    const textType =
      cls.kind === 'title' ||
      cls.kind === 'subtitle' ||
      cls.kind === 'sectionBar' ||
      cls.kind === 'subHeading' ||
      cls.kind === 'instruction'
        ? cls.kind
        : 'paragraph';

    if (textType === 'title' && title === 'Untitled Assignment') {
      title = current.trimmed;
      const numMatch = current.trimmed.match(/(\d+)/);
      if (numMatch && numMatch[1]) number = numMatch[1];
    }

    // If a paragraph contains long inline underscore blanks in worksheet mode, keep text intact
    // and offer a fill-in answer area right below if it's purely a prompt with blanks
    blocks.push({
      id: makeId('blk', blockSeq++),
      type: textType,
      runs: parseInlineRuns(current.trimmed),
      source,
      keepWithNext: textType === 'sectionBar' || textType === 'subHeading' ? true : undefined,
    });
    i += 1;
  }

  const doc: AssignmentDoc = {
    schemaVersion: 1,
    id,
    mode,
    meta: {
      title,
      number,
      totalMarks,
    },
    theme,
    blocks,
    assets: {},
  };

  const warnings = runSmartWarnings(doc);
  const lowConfidenceCount = blocks.filter((b) => b.source && b.source.confidence < 0.7).length;
  const integrityPassed = verifyTextIntegrity(rawText, doc);

  return {
    doc,
    warnings,
    stats: {
      sourceLines: lines.length,
      blockCount: blocks.length,
      lowConfidenceCount,
      integrityPassed,
    },
  };
}

/**
 * Text-integrity check mandated by spec:
 * Confirms every non-blank, non-underscore-only, non-markdown-divider source line's
 * core words appear in the parsed document in order.
 */
export function verifyTextIntegrity(rawText: string, doc: AssignmentDoc): boolean {
  const lines = normaliseText(rawText);
  const fullModelText = doc.blocks
    .map(blockToPlainText)
    .join('\n')
    .toLowerCase()
    .replace(/\s+/g, ' ');

  let cursor = 0;
  for (const line of lines) {
    // Skip pure markdown table dividers or pure underscores converted to ruled lines
    if (/^[\s|:\-]+$/.test(line.trimmed) || /^_{3,}(?:\s+_{3,})*$/.test(line.trimmed)) {
      continue;
    }
    // Strip markdown emphasis/prefixes that parser moved into labels
    const core = line.trimmed
      .replace(/^(\d+[.)]|[a-z][.)]|\([a-z0-9ivx]+\)|[•●▪◦\-*–])\s+/i, '')
      .replace(/\*\*|_/g, '')
      .replace(/\|/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    if (!core) continue;

    // Extract alphanumeric tokens to verify order without failing on punctuation spacing
    const tokens = core.split(/\s+/).filter((t) => t.replace(/[^a-z0-9\u0900-\u097F]/gi, '').length > 0);
    for (const token of tokens) {
      const cleanToken = token.replace(/^[^a-z0-9\u0900-\u097F]+|[^a-z0-9\u0900-\u097F]+$/gi, '');
      if (!cleanToken) continue;
      const foundIdx = fullModelText.indexOf(cleanToken, cursor);
      if (foundIdx === -1) {
        return false;
      }
      cursor = foundIdx + cleanToken.length;
    }
  }
  return true;
}
