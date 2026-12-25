import { describe, expect, it } from 'vitest';
import { CLASSIC_ACADEMIC_THEME } from '@/lib/model/defaultTheme';
import { createProjectFileEnvelope, migrateAssignmentDoc } from '@/lib/model/migrations';
import { createBlankWorksheet } from '@/lib/model/sampleAssignments';
import { formatPageNumber, resolveTheme } from '@/lib/render/themeResolver';
import { buildPdfDefinition, containsDevanagari } from '@/lib/render/pdfBuilder';

describe('Document model, migrations, and render pipeline', () => {
  it('round-trips a project file through .acraft.json envelope and schema migration', () => {
    const doc = createBlankWorksheet('test-doc-1', 'Test Worksheet');
    const json = createProjectFileEnvelope(doc);
    const restored = migrateAssignmentDoc(JSON.parse(json));
    expect(restored.schemaVersion).toBe(1);
    expect(restored.id).toBe('test-doc-1');
    expect(restored.blocks.length).toBe(doc.blocks.length);
  });

  it('resolves Classic Academic A4 dimensions identically for DOCX and PDF', () => {
    const resolved = resolveTheme(CLASSIC_ACADEMIC_THEME);
    expect(resolved.pageWidthTwips).toBe(11906);
    expect(resolved.pageHeightTwips).toBe(16838);
    expect(resolved.marginsTwips.header).toBe(576);
    expect(resolved.marginsTwips.footer).toBe(500);
    expect(resolved.usableWidthMm).toBeCloseTo(171.9, 1);
  });

  it('formats page numbers in all four supported styles', () => {
    expect(formatPageNumber(2, 13, 'n', 1)).toBe('2');
    expect(formatPageNumber(2, 13, 'Page n', 1)).toBe('Page 2');
    expect(formatPageNumber(2, 13, 'n / N', 1)).toBe('2 / 13');
    expect(formatPageNumber(4, 13, 'roman', 1)).toBe('iv');
  });

  it('builds a valid pdfmake document definition and detects Devanagari', () => {
    const doc = createBlankWorksheet('dev-1', 'मराठी स्वाध्याय');
    doc.blocks.push({ id: 'd1', type: 'paragraph', runs: [{ text: 'नमस्कार विद्यार्थी' }] });
    const def = buildPdfDefinition(doc);
    expect(def.pageSize).toBe('A4');
    expect(containsDevanagari(doc)).toBe(true);
  });
});
