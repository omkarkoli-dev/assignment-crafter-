import type { Run } from '../model/types';

export type LineKind =
  | 'title'
  | 'subtitle'
  | 'sectionBar'
  | 'subHeading'
  | 'question'
  | 'instruction'
  | 'listItem'
  | 'tableRow'
  | 'studentDetails'
  | 'letterLine'
  | 'blankLine'
  | 'paragraph';

export interface Classification {
  kind: LineKind;
  confidence: number;
  label?: string;
  ordered?: boolean;
  marks?: number;
  maxWords?: number;
  boxVariant?: 'note' | 'letter' | 'prompt' | 'caution' | 'warning';
}

export function extractMarks(text: string): number | undefined {
  const match = text.match(/[\[(]\s*(\d+(?:\.\d+)?)\s*(?:marks?|pts?|points?|M)\s*[\])]/i);
  if (match && match[1]) {
    return Number(match[1]);
  }
  const trailing = text.match(/(?:total\s+marks?|max\.?\s+marks?)\s*[:=-]\s*(\d+(?:\.\d+)?)/i);
  if (trailing && trailing[1]) {
    return Number(trailing[1]);
  }
  return undefined;
}

export function extractMaxWords(text: string): number | undefined {
  const rangeMatch = text.match(/\(?\s*(\d+)\s*[-–—to]+\s*(\d+)\s*words?\s*\)?/i);
  if (rangeMatch && rangeMatch[2]) {
    return Number(rangeMatch[2]);
  }
  const singleMatch = text.match(/\(?\s*(?:max\.?|about|around|in)?\s*(\d+)\s*words?\s*\)?/i);
  if (singleMatch && singleMatch[1]) {
    return Number(singleMatch[1]);
  }
  return undefined;
}

/**
 * Answer space sizing rule from spec:
 * Lines = ceil(maximum words / 10), at least 2.
 * Without a word limit: short answer 3, explain/describe 8, letter/email 18.
 */
export function computeAnswerLines(text: string): number {
  const maxWords = extractMaxWords(text);
  if (maxWords !== undefined && maxWords > 0) {
    return Math.max(2, Math.ceil(maxWords / 10));
  }
  const lower = text.toLowerCase();
  if (/\b(letter|email|application|memo|report|essay)\b/.test(lower)) {
    return 18;
  }
  if (/\b(explain|describe|discuss|elaborate|compare|analyse|analyze|justify|evaluate)\b/.test(lower)) {
    return 8;
  }
  return 3;
}

/**
 * Parses lightweight markdown inline emphasis (**bold**, _italic_) without altering words.
 */
export function parseInlineRuns(text: string): Run[] {
  const runs: Run[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|_[^_]+_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      runs.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('_') && token.endsWith('_')) {
      runs.push({ text: token.slice(1, -1), italic: true });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    runs.push({ text: text.slice(lastIndex) });
  }
  return runs.length > 0 ? runs : [{ text }];
}

/**
 * Pure scored rule classifier matching the spec's exact confidence hierarchy:
 * - Explicit DOCX/HTML style: 1.0 (handled in HTML importer)
 * - Keyword + number (e.g. "Question 2", "Section A", "ASSIGNMENT NO. 10"): 0.95
 * - List marker ("1.", "a)", "(i)", "•"): 0.90
 * - Keyword alone ("Instruction:", "Note:", "Name:"): 0.75
 * - Short line in capitals: 0.65
 * - Short line without end punctuation followed by a paragraph: 0.55
 * - Otherwise paragraph: 0.80
 * Ties go to the earlier rule.
 */
export function classifyLine(
  line: string,
  index: number,
  nextLine?: string
): Classification {
  const trimmed = line.trim();
  const marks = extractMarks(trimmed);
  const maxWords = extractMaxWords(trimmed);

  // 1. Table row (tabs or pipes)
  if (
    (trimmed.includes('|') && trimmed.split('|').filter((c) => c.trim().length > 0).length >= 2) ||
    trimmed.includes('\t')
  ) {
    return { kind: 'tableRow', confidence: 0.92 };
  }

  // 2. Title keyword + number (e.g. ASSIGNMENT NO. 10, EXPERIMENT 3)
  if (/^(?:ASSIGNMENT|EXPERIMENT|WORKSHEET|PRACTICAL|TUTORIAL|LAB)\s*(?:NO\.?|#)?\s*\d+/i.test(trimmed)) {
    return { kind: 'title', confidence: 0.95 };
  }

  // 3. Section bar (Section A, Part 1, Unit 2, Module 3)
  if (/^(?:Section|Part|Unit|Module|Task)\s+[A-Z0-9]+(?:[:.\-–\s].*)?$/i.test(trimmed)) {
    return { kind: 'sectionBar', confidence: 0.95 };
  }

  // 4. Question (Q.1, Q1, Question 2:, Exercise 3)
  const qMatch = trimmed.match(/^(Q\.?\s*\d+[a-z]?|Question\s+\d+|Exercise\s+\d+|Problem\s+\d+)\s*[:.)\-]?\s*/i);
  if (qMatch && qMatch[1]) {
    return {
      kind: 'question',
      confidence: 0.95,
      label: qMatch[1].replace(/\s+/g, ' ').trim(),
      marks,
      maxWords,
    };
  }

  // 5. Student details (Name:, Roll No, PRN, Division)
  if (/\b(?:Name|Roll\s*No\.?|PRN|Seat\s*No\.?|Student\s*ID)\s*[:_]/i.test(trimmed)) {
    return { kind: 'studentDetails', confidence: 0.9 };
  }

  // 6. List markers (1., a), (i), •, -, *)
  const orderedMatch = trimmed.match(/^(\d+[.)]|[a-z][.)]|\([a-z0-9ivx]+\))\s+/i);
  if (orderedMatch && orderedMatch[1]) {
    return {
      kind: 'listItem',
      confidence: 0.9,
      ordered: true,
      label: orderedMatch[1],
      marks,
      maxWords,
    };
  }
  const bulletMatch = trimmed.match(/^([•●▪◦\-*–])\s+/);
  if (bulletMatch) {
    return {
      kind: 'listItem',
      confidence: 0.9,
      ordered: false,
      label: '•',
      marks,
      maxWords,
    };
  }

  // 7. Letter / email signals
  if (/^(?:Dear\s+|Subject\s*:|To\s*:|From\s*:|Yours\s+(?:faithfully|sincerely|truly)|Warm\s+regards|Best\s+regards)/i.test(trimmed)) {
    return { kind: 'letterLine', confidence: 0.85, boxVariant: 'letter' };
  }

  // 8. Pure underscore blank line (3+ underscores and little else)
  if (/^_{3,}(?:\s+_{3,})*$/.test(trimmed)) {
    return { kind: 'blankLine', confidence: 0.9 };
  }

  // 9. Keyword alone (Instruction:, Note:, Situation:, Caution:, Warning:)
  const instrMatch = trimmed.match(/^(Instruction|Instructions|Directions?|Guidelines?)\s*:/i);
  if (instrMatch) {
    return { kind: 'instruction', confidence: 0.75 };
  }
  const boxMatch = trimmed.match(/^(Note|Situation|Prompt|Scenario|Caution|Warning)\s*:/i);
  if (boxMatch && boxMatch[1]) {
    const key = boxMatch[1].toLowerCase();
    const variant =
      key === 'caution'
        ? 'caution'
        : key === 'warning'
        ? 'warning'
        : key === 'situation' || key === 'prompt' || key === 'scenario'
        ? 'prompt'
        : 'note';
    return { kind: 'instruction', confidence: 0.75, boxVariant: variant };
  }

  // 10. Short line in ALL CAPS (first 2 lines -> title/subtitle, later -> subHeading)
  const lettersOnly = trimmed.replace(/[^A-Za-z]/g, '');
  if (
    lettersOnly.length >= 4 &&
    lettersOnly === lettersOnly.toUpperCase() &&
    trimmed.length <= 90
  ) {
    if (index === 0) return { kind: 'title', confidence: 0.65 };
    if (index === 1) return { kind: 'subtitle', confidence: 0.65 };
    return { kind: 'subHeading', confidence: 0.65 };
  }

  // 11. Short line without end punctuation followed by a paragraph (confidence 0.55 -> flagged amber)
  if (
    trimmed.length <= 65 &&
    !/[.!?;:]$/.test(trimmed) &&
    nextLine &&
    nextLine.trim().length > 40
  ) {
    return { kind: 'subHeading', confidence: 0.55 };
  }

  // 12. Fallback paragraph (0.80)
  return { kind: 'paragraph', confidence: 0.8, marks, maxWords };
}
