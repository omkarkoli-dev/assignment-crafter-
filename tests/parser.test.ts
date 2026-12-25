import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseRawAssignment, verifyTextIntegrity } from '@/lib/parse/parser';
import { computeAnswerLines } from '@/lib/parse/rules';

const loadFixture = (name: string) =>
  fs.readFileSync(path.resolve(__dirname, 'fixtures', name), 'utf8');

describe('Rule-based parser & smart warnings', () => {
  it('passes text-integrity on every fixture without silently altering words', () => {
    const fixtures = [
      'assignment-7-worksheet.txt',
      'assignment-8-tables-and-blanks.txt',
      'assignment-9-broken-steps.txt',
      'assignment-10-guideline.txt',
      'assignment-devanagari.txt',
    ];
    for (const f of fixtures) {
      const raw = loadFixture(f);
      const res = parseRawAssignment(raw, { mode: 'worksheet' });
      expect(res.stats.integrityPassed, `Integrity failed on ${f}`).toBe(true);
      expect(verifyTextIntegrity(raw, res.doc)).toBe(true);
    }
  });

  it('adds no answer blocks in Guideline mode (Assignment 10)', () => {
    const raw = loadFixture('assignment-10-guideline.txt');
    const res = parseRawAssignment(raw, { mode: 'guideline' });
    const hasAnswer = res.doc.blocks.some(
      (b) => b.type === 'answer' || (b.type === 'question' && b.children.some((c) => c.type === 'answer'))
    );
    expect(hasAnswer).toBe(false);
  });

  it('flags duplicate question numbers, duplicate table rows, and marks mismatch (Assignment 8)', () => {
    const raw = loadFixture('assignment-8-tables-and-blanks.txt');
    const res = parseRawAssignment(raw, { mode: 'worksheet' });
    const codes = new Set(res.warnings.map((w) => w.code));
    expect(codes.has('DUPLICATE_QUESTION_NUMBER')).toBe(true);
    expect(codes.has('DUPLICATE_TABLE_ROW')).toBe(true);
    expect(codes.has('MARKS_MISMATCH')).toBe(true);
    expect(res.doc.blocks.some((b) => b.type === 'answer')).toBe(true);
  });

  it('flags cut-off steps and conflicting durations without modifying text (Assignment 9)', () => {
    const raw = loadFixture('assignment-9-broken-steps.txt');
    const res = parseRawAssignment(raw, { mode: 'guideline' });
    const codes = new Set(res.warnings.map((w) => w.code));
    expect(codes.has('UNFINISHED_SENTENCE')).toBe(true);
    expect(codes.has('CONFLICTING_DURATION')).toBe(true);
  });

  it('computes answer lines according to spec rules', () => {
    expect(computeAnswerLines('Explain your answer (100-120 words)')).toBe(12);
    expect(computeAnswerLines('Write a formal letter to the principal.')).toBe(18);
    expect(computeAnswerLines('Describe the architecture.')).toBe(8);
    expect(computeAnswerLines('Define encapsulation.')).toBe(3);
  });
});
