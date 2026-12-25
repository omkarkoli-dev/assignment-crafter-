import { migrateAssignmentDoc } from '../model/migrations';
import type { AssignmentDoc, Mode } from '../model/types';
import { sanitiseHtml } from './normalise';
import { parseRawAssignment, type ParseResult } from './parser';

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB safety guard

/**
 * Converts sanitised clipboard or mammoth HTML into structured text while preserving
 * headings, lists, and tables as parseable markers.
 */
export function htmlToStructuredText(dirtyHtml: string): string {
  const clean = sanitiseHtml(dirtyHtml);
  if (typeof DOMParser === 'undefined') {
    return clean.replace(/<[^>]+>/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(clean, 'text/html');
  const lines: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (text) lines.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr'));
      for (const row of rows) {
        const cells = Array.from(row.querySelectorAll('th, td')).map((c) =>
          (c.textContent ?? '').replace(/\s+/g, ' ').trim()
        );
        if (cells.some(Boolean)) {
          lines.push(cells.join(' | '));
        }
      }
      return;
    }

    if (tag === 'li') {
      const parentTag = el.parentElement?.tagName.toLowerCase();
      const prefix = parentTag === 'ol' ? '1. ' : '• ';
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text) lines.push(`${prefix}${text}`);
      return;
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'p' || tag === 'div') {
      const hasBlockChildren = Array.from(el.children).some((c) =>
        ['p', 'div', 'table', 'ul', 'ol', 'h1', 'h2', 'h3'].includes(c.tagName.toLowerCase())
      );
      if (!hasBlockChildren) {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text) lines.push(text);
        return;
      }
    }

    Array.from(el.childNodes).forEach(walk);
  };

  walk(doc.body);
  return lines.join('\n');
}

export async function importFile(
  file: File,
  mode: Mode
): Promise<{ kind: 'parsed'; result: ParseResult } | { kind: 'project'; doc: AssignmentDoc }> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File exceeds the 15 MB safety limit.');
  }

  const name = file.name.toLowerCase();

  // AssignCraft project file (.acraft.json)
  if (name.endsWith('.acraft.json') || name.endsWith('.json')) {
    const raw = JSON.parse(await file.text()) as unknown;
    const doc = migrateAssignmentDoc(raw);
    return { kind: 'project', doc };
  }

  // Plain text or Markdown
  if (name.endsWith('.txt') || name.endsWith('.md') || name.endsWith('.markdown')) {
    const text = await file.text();
    return { kind: 'parsed', result: parseRawAssignment(text, { mode }) };
  }

  // DOCX via mammoth (lazy loaded)
  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth');
    const arrayBuffer = await file.arrayBuffer();
    const converted = await mammoth.convertToHtml({ arrayBuffer });
    const structured = htmlToStructuredText(converted.value);
    return { kind: 'parsed', result: parseRawAssignment(structured, { mode }) };
  }

  // Text-PDF via pdfjs-dist (lazy loaded)
  if (name.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    const pageTexts: string[] = [];

    for (let p = 1; p <= pdf.numPages; p += 1) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pageTexts.push(strings.join(' '));
    }

    const joined = pageTexts.join('\n');
    if (joined.trim().length < 10) {
      throw new Error(
        'This PDF appears to be scanned (no selectable text). Version 1 supports text-based PDFs; paste text or upload DOCX/TXT instead.'
      );
    }
    return { kind: 'parsed', result: parseRawAssignment(joined, { mode }) };
  }

  throw new Error('Unsupported file type. Upload DOCX, TXT, Markdown, text-PDF, or .acraft.json.');
}
