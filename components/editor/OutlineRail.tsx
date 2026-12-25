'use client';

import React, { useState } from 'react';
import {
  FileText,
  Palette,
  Plus,
  Search,
  Shapes,
  Sparkles,
} from 'lucide-react';
import type { Block, BlockType } from '@/lib/model/types';
import { useEditorStore } from '@/lib/storage/store';
import { blockToPlainText } from '@/lib/parse/warnings';
import { Button, SegmentedControl, TextField } from '@/components/ui';
import { usePwa } from '@/components/pwa/PwaProvider';

export interface OutlineRailProps {
  onOpenDesign: () => void;
  onOpenDiagrams: () => void;
  onOpenAi: () => void;
  onJumpToBlock: (blockId: string) => void;
}

const QUICK_ADD_TYPES: { type: BlockType; label: string }[] = [
  { type: 'sectionBar', label: 'Section bar' },
  { type: 'question', label: 'Question' },
  { type: 'paragraph', label: 'Paragraph' },
  { type: 'instruction', label: 'Instruction' },
  { type: 'list', label: 'List' },
  { type: 'table', label: 'Table' },
  { type: 'box', label: 'Callout / Letter' },
  { type: 'answer', label: 'Answer space' },
  { type: 'studentDetails', label: 'Student details' },
  { type: 'pageBreak', label: 'Page break' },
];

export function createEmptyBlock(type: BlockType): Block {
  const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'title':
      return { id, type: 'title', runs: [{ text: 'ASSIGNMENT TITLE', bold: true }] };
    case 'subtitle':
      return { id, type: 'subtitle', runs: [{ text: 'Subtitle or Subject' }] };
    case 'sectionBar':
      return { id, type: 'sectionBar', runs: [{ text: 'Section A', bold: true }], keepWithNext: true };
    case 'subHeading':
      return { id, type: 'subHeading', runs: [{ text: 'Sub-heading', bold: true }], keepWithNext: true };
    case 'instruction':
      return { id, type: 'instruction', runs: [{ text: 'Instruction: Answer all questions.' }] };
    case 'paragraph':
      return { id, type: 'paragraph', runs: [{ text: 'Enter text here.' }] };
    case 'question':
      return {
        id,
        type: 'question',
        label: 'Q.1',
        marks: 5,
        runs: [{ text: 'Write your question here.' }],
        children: [{ id: `${id}-ans`, type: 'answer', kind: 'lines', lines: 3 }],
      };
    case 'list':
      return {
        id,
        type: 'list',
        ordered: true,
        items: [{ label: '1.', runs: [{ text: 'First item' }], level: 0 }],
      };
    case 'studentDetails':
      return { id, type: 'studentDetails', fields: ['Name', 'Roll No.', 'Division', 'Date'] };
    case 'table':
      return {
        id,
        type: 'table',
        widths: [30, 70],
        header: ['Item', 'Description'],
        rows: [[{ paragraphs: [[{ text: '' }]] }, { paragraphs: [[{ text: '' }]] }]],
        repeatHeader: true,
      };
    case 'box':
      return { id, type: 'box', variant: 'note', paragraphs: [[{ text: 'Note: Add important guidance here.' }]] };
    case 'answer':
      return { id, type: 'answer', kind: 'lines', lines: 4 };
    case 'image':
    case 'diagram':
      return { id, type, assetId: '', widthMm: 120, caption: 'Figure 1' };
    case 'pageBreak':
      return { id, type: 'pageBreak' };
  }
}

export function OutlineRail({
  onOpenDesign,
  onOpenDiagrams,
  onOpenAi,
  onJumpToBlock,
}: OutlineRailProps) {
  const doc = useEditorStore((s) => s.doc);
  const setMode = useEditorStore((s) => s.setMode);
  const addBlock = useEditorStore((s) => s.addBlock);
  const findAndReplace = useEditorStore((s) => s.findAndReplace);
  const { isOffline } = usePwa();

  const [showAdd, setShowAdd] = useState(false);
  const [showFind, setShowFind] = useState(false);
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [replacedCount, setReplacedCount] = useState<number | null>(null);

  if (!doc) return null;

  const outlineItems = doc.blocks.filter((b) =>
    ['title', 'sectionBar', 'subHeading', 'question', 'table', 'diagram', 'image'].includes(b.type)
  );

  return (
    <aside className="no-print w-full lg:w-[240px] shrink-0 flex flex-col gap-3 p-3 border-r border-[var(--line)]/20 overflow-y-auto">
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
          Mode
        </span>
        <SegmentedControl
          ariaLabel="Document mode"
          value={doc.mode}
          onChange={setMode}
          options={[
            { value: 'worksheet', label: 'Worksheet' },
            { value: 'guideline', label: 'Guideline' },
          ]}
          className="w-full justify-between"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => setShowAdd((v) => !v)}
          className="w-full justify-start"
        >
          Add block
        </Button>

        {showAdd && (
          <div className="grid grid-cols-2 gap-1.5 p-2 rounded-[12px] neu-inset">
            {QUICK_ADD_TYPES.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => {
                  addBlock(createEmptyBlock(item.type));
                  setShowAdd(false);
                }}
                className="text-left text-[12px] font-medium px-2 py-2 rounded-[8px] neu-raised-1 text-[var(--text)] cursor-pointer"
              >
                + {item.label}
              </button>
            ))}
          </div>
        )}

        <Button
          variant="secondary"
          icon={<Shapes className="h-4 w-4" />}
          onClick={onOpenDiagrams}
          className="w-full justify-start"
        >
          Diagram studio
        </Button>

        <Button
          variant="secondary"
          icon={<Palette className="h-4 w-4" />}
          onClick={onOpenDesign}
          className="w-full justify-start"
        >
          Design & Theme
        </Button>

        <Button
          variant="secondary"
          icon={<Sparkles className="h-4 w-4" />}
          onClick={onOpenAi}
          disabled={isOffline}
          className="w-full justify-start"
        >
          {isOffline ? 'AI (Needs internet)' : 'AI helper'}
        </Button>

        <Button
          variant="quiet"
          icon={<Search className="h-4 w-4" />}
          onClick={() => setShowFind((v) => !v)}
          className="w-full justify-start"
        >
          Find & Replace
        </Button>

        {showFind && (
          <div className="flex flex-col gap-2 p-2.5 rounded-[12px] neu-raised-2">
            <TextField
              label="Find"
              value={findTerm}
              onChange={(e) => setFindTerm(e.target.value)}
              placeholder="Text to find"
            />
            <TextField
              label="Replace"
              value={replaceTerm}
              onChange={(e) => setReplaceTerm(e.target.value)}
              placeholder="Replacement"
            />
            <Button
              variant="primary"
              onClick={() => {
                const count = findAndReplace(findTerm, replaceTerm);
                setReplacedCount(count);
              }}
            >
              Replace all
            </Button>
            {replacedCount !== null && (
              <span className="text-[12px] text-[var(--muted)]">
                Replaced {replacedCount} occurrence{replacedCount === 1 ? '' : 's'}.
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1 mt-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] px-1">
          Outline ({outlineItems.length})
        </span>
        {outlineItems.length === 0 ? (
          <span className="text-[12px] text-[var(--muted)] px-1">
            Add headings or questions to see the outline.
          </span>
        ) : (
          <nav aria-label="Document outline" className="flex flex-col gap-1">
            {outlineItems.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onJumpToBlock(b.id)}
                className="flex items-center gap-2 text-left px-2.5 py-2 rounded-[8px] text-[12px] text-[var(--text)] hover:bg-white/50 cursor-pointer truncate"
              >
                <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                <span className="truncate">
                  {b.type === 'question' ? `${b.label} ` : ''}
                  {blockToPlainText(b).slice(0, 36) || b.type}
                </span>
              </button>
            ))}
          </nav>
        )}
      </div>
    </aside>
  );
}
