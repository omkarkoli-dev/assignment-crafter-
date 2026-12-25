import type { AssignmentDoc, Block, Run, WarningItem } from '../model/types';

export function runsToPlainText(runs: Run[]): string {
  return runs.map((r) => r.text).join('');
}

export function blockToPlainText(block: Block): string {
  switch (block.type) {
    case 'title':
    case 'subtitle':
    case 'sectionBar':
    case 'subHeading':
    case 'instruction':
    case 'paragraph':
      return runsToPlainText(block.runs);
    case 'question':
      return `${block.label} ${runsToPlainText(block.runs)} ${block.children.map(blockToPlainText).join(' ')}`.trim();
    case 'list':
      return block.items.map((i) => `${i.label ?? ''} ${runsToPlainText(i.runs)}`).join('\n');
    case 'studentDetails':
      return block.fields.join(' ');
    case 'table':
      return [
        block.header.join(' '),
        ...block.rows.map((row) =>
          row.map((cell) => cell.paragraphs.map(runsToPlainText).join(' ')).join(' ')
        ),
      ].join('\n');
    case 'box':
      return block.paragraphs.map(runsToPlainText).join('\n');
    case 'answer':
      return block.prefix ?? '';
    case 'image':
    case 'diagram':
      return block.caption ?? '';
    case 'pageBreak':
      return '';
  }
}

/**
 * Runs all 8+ no-AI smart warnings defined in the AssignCraft spec.
 * Never mutates the document; returns actionable warnings for the user.
 */
export function runSmartWarnings(doc: AssignmentDoc): WarningItem[] {
  const warnings: WarningItem[] = [];
  let seq = 1;
  const push = (w: Omit<WarningItem, 'id'>) => {
    warnings.push({ id: `warn-${seq++}`, ...w });
  };

  // Collect all questions (top-level or nested)
  const questionNums: { num: number; blockId: string; label: string }[] = [];
  let questionMarksSum = 0;
  let rubricMarksSum = 0;
  const durations = new Set<number>();

  const inspectBlock = (block: Block) => {
    // Low confidence warning
    if (block.source && block.source.confidence < 0.7) {
      push({
        code: 'LOW_CONFIDENCE_BLOCK',
        severity: 'info',
        message: `Low confidence (${Math.round(block.source.confidence * 100)}%) on ${block.type} block — check its type.`,
        blockId: block.id,
      });
    }

    const text = blockToPlainText(block);

    // Extract durations (e.g., "5-minute pitch", "two minutes", "2 mins")
    const numericDur = text.matchAll(/\b(\d+)\s*[-–]?\s*(?:min(?:ute)?s?)\b/gi);
    for (const m of numericDur) {
      if (m[1]) durations.add(Number(m[1]));
    }
    const wordMap: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, fifteen: 15,
    };
    const wordDur = text.matchAll(/\b(one|two|three|four|five|six|seven|eight|ten|fifteen)\s*[-–]?\s*minutes?\b/gi);
    for (const m of wordDur) {
      const val = m[1] ? wordMap[m[1].toLowerCase()] : undefined;
      if (val) durations.add(val);
    }

    // Question checks
    if (block.type === 'question') {
      const qText = runsToPlainText(block.runs).trim();
      if (qText.length === 0) {
        push({
          code: 'EMPTY_QUESTION',
          severity: 'warn',
          message: `Question "${block.label}" has no prompt text.`,
          blockId: block.id,
        });
      }
      const numMatch = block.label.match(/(\d+)/);
      if (numMatch && numMatch[1]) {
        questionNums.push({ num: Number(numMatch[1]), blockId: block.id, label: block.label });
      }
      if (typeof block.marks === 'number') {
        questionMarksSum += block.marks;
      }
      block.children.forEach(inspectBlock);
    }

    // Unfinished sentence / cut-off step check
    if (
      block.type === 'paragraph' ||
      block.type === 'instruction' ||
      block.type === 'list'
    ) {
      const lines = block.type === 'list' ? block.items.map((i) => runsToPlainText(i.runs)) : [text];
      for (const l of lines) {
        const t = l.trim();
        if (
          t.length > 15 &&
          (/\b(and|or|to|with|for|of|the|a|an|in|on|by|from|that|which|including)$/i.test(t) ||
            /[,;:\-–]$/.test(t))
        ) {
          push({
            code: 'UNFINISHED_SENTENCE',
            severity: 'warn',
            message: `Possible cut-off sentence: "…${t.slice(-36)}"`,
            blockId: block.id,
          });
        }
      }
    }

    // Table checks: duplicate rows, overflow, rubric marks sum
    if (block.type === 'table') {
      if (block.header.length > 7) {
        push({
          code: 'TABLE_OVERFLOW',
          severity: 'warn',
          message: `Table has ${block.header.length} columns and may overflow portrait A4 width.`,
          blockId: block.id,
        });
      }

      const seenRows = new Set<string>();
      const marksColIdx = block.header.findIndex((h) => /marks?|points?|weight|score/i.test(h));

      block.rows.forEach((row, rIdx) => {
        const sig = row
          .map((cell) => cell.paragraphs.map(runsToPlainText).join(' ').trim().toLowerCase())
          .join('||');
        if (sig.replace(/\|/g, '').length > 0) {
          if (seenRows.has(sig)) {
            push({
              code: 'DUPLICATE_TABLE_ROW',
              severity: 'warn',
              message: `Duplicate table row detected at row ${rIdx + 1}.`,
              blockId: block.id,
              fixable: true,
              fixLabel: 'Remove duplicate rows',
            });
          } else {
            seenRows.add(sig);
          }
        }

        if (marksColIdx >= 0 && row[marksColIdx]) {
          const valStr = row[marksColIdx]!.paragraphs.map(runsToPlainText).join(' ').trim();
          const num = Number(valStr.replace(/[^0-9.]/g, ''));
          if (!Number.isNaN(num) && num > 0 && !/total/i.test(sig)) {
            rubricMarksSum += num;
          }
        }
      });
    }
  };

  doc.blocks.forEach(inspectBlock);

  // Duplicate or skipped question numbers
  const seenQ = new Set<number>();
  let prevNum = 0;
  for (const q of questionNums) {
    if (seenQ.has(q.num)) {
      push({
        code: 'DUPLICATE_QUESTION_NUMBER',
        severity: 'warn',
        message: `Duplicate question number "${q.label}" detected.`,
        blockId: q.blockId,
        fixable: true,
        fixLabel: 'Renumber questions',
      });
    } else {
      if (prevNum > 0 && q.num > prevNum + 1) {
        push({
          code: 'SKIPPED_QUESTION_NUMBER',
          severity: 'warn',
          message: `Skipped question number between Q.${prevNum} and ${q.label}.`,
          blockId: q.blockId,
          fixable: true,
          fixLabel: 'Renumber questions',
        });
      }
      seenQ.add(q.num);
      prevNum = q.num;
    }
  }

  // Marks mismatch check
  const statedTotal = doc.meta.totalMarks;
  if (typeof statedTotal === 'number' && statedTotal > 0) {
    if (questionMarksSum > 0 && questionMarksSum !== statedTotal) {
      push({
        code: 'MARKS_MISMATCH',
        severity: 'warn',
        message: `Stated total marks (${statedTotal}) do not match sum of question marks (${questionMarksSum}).`,
      });
    }
    if (rubricMarksSum > 0 && rubricMarksSum !== statedTotal) {
      push({
        code: 'MARKS_MISMATCH',
        severity: 'warn',
        message: `Stated total marks (${statedTotal}) do not match rubric table total (${rubricMarksSum}).`,
      });
    }
  }

  // Conflicting durations check
  if (durations.size >= 2) {
    const sorted = Array.from(durations).sort((a, b) => a - b);
    push({
      code: 'CONFLICTING_DURATION',
      severity: 'warn',
      message: `Multiple different durations mentioned (${sorted.map((d) => `${d} min`).join(', ')}) — verify consistency.`,
    });
  }

  // Nearly blank page check (trailing pageBreak or consecutive pageBreaks)
  for (let i = 0; i < doc.blocks.length; i += 1) {
    const b = doc.blocks[i];
    const next = doc.blocks[i + 1];
    if (b?.type === 'pageBreak' && (!next || next.type === 'pageBreak')) {
      push({
        code: 'NEARLY_BLANK_PAGE',
        severity: 'info',
        message: 'A page break may leave a nearly blank page.',
        blockId: b.id,
      });
    }
  }

  return warnings;
}
