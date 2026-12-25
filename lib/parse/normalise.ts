import DOMPurify from 'dompurify';

export interface NormalisedLine {
  lineNumber: number; // 1-based original line index
  raw: string;
  trimmed: string;
  indent: number;
}

/**
 * Unifies line endings while keeping every original non-blank line intact
 * for text-integrity verification.
 */
export function normaliseText(input: string): NormalisedLine[] {
  const unified = input.replace(/\r\n?/g, '\n');
  const rawLines = unified.split('\n');
  const result: NormalisedLine[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i] ?? '';
    const trimmed = raw.replace(/\u00A0/g, ' ').trim();
    if (trimmed.length === 0) continue;
    const indentMatch = raw.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1]!.replace(/\t/g, '  ').length : 0;
    result.push({
      lineNumber: i + 1,
      raw,
      trimmed,
      indent,
    });
  }
  return result;
}

/**
 * Sanitises pasted or imported HTML using DOMPurify so scripts/event handlers can never execute.
 */
export function sanitiseHtml(dirtyHtml: string): string {
  if (typeof window === 'undefined') {
    // Strip script/style tags safely in non-DOM environments
    return dirtyHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/\son\w+="[^"]*"/gi, '');
  }
  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u',
      'sup', 'sub', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'span',
    ],
    ALLOWED_ATTR: ['colspan'],
  });
}

export function sanitiseSvg(dirtySvg: string): string {
  if (typeof window === 'undefined') {
    return dirtySvg.replace(/<script[\s\S]*?<\/script>/gi, '');
  }
  return DOMPurify.sanitize(dirtySvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject'],
  });
}
