'use client';

import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertCircle,
  Copy,
  GripVertical,
  Merge,
  MoreVertical,
  Scissors,
  Trash2,
} from 'lucide-react';
import type { AnswerKind, Block, BlockType, BoxVariant } from '@/lib/model/types';
import { useEditorStore } from '@/lib/storage/store';
import { runsToPlainText } from '@/lib/parse/warnings';
import { useToast } from '@/components/ui';

const BLOCK_TYPE_OPTIONS: { value: BlockType; label: string }[] = [
  { value: 'title', label: 'Title' },
  { value: 'subtitle', label: 'Subtitle' },
  { value: 'sectionBar', label: 'Section bar' },
  { value: 'subHeading', label: 'Sub-heading' },
  { value: 'question', label: 'Question' },
  { value: 'instruction', label: 'Instruction' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'list', label: 'List' },
  { value: 'table', label: 'Table' },
  { value: 'box', label: 'Box / Letter' },
  { value: 'studentDetails', label: 'Student details' },
  { value: 'answer', label: 'Answer area' },
  { value: 'image', label: 'Image' },
  { value: 'diagram', label: 'Diagram' },
  { value: 'pageBreak', label: 'Page break' },
];

export interface BlockCardProps {
  block: Block;
  selected: boolean;
}

export function BlockCard({ block, selected }: BlockCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  });

  const updateBlock = useEditorStore((s) => s.updateBlock);
  const changeBlockType = useEditorStore((s) => s.changeBlockType);
  const deleteBlocks = useEditorStore((s) => s.deleteBlocks);
  const duplicateBlock = useEditorStore((s) => s.duplicateBlock);
  const mergeWithNext = useEditorStore((s) => s.mergeWithNext);
  const splitBlock = useEditorStore((s) => s.splitBlock);
  const toggleSelectBlock = useEditorStore((s) => s.toggleSelectBlock);
  const undo = useEditorStore((s) => s.undo);
  const assets = useEditorStore((s) => s.doc?.assets ?? {});
  const { showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);

  const isLowConfidence = Boolean(block.source && block.source.confidence < 0.7);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      id={`block-${block.id}`}
      ref={setNodeRef}
      style={style}
      className={`rounded-[16px] neu-raised-2 p-3.5 transition-all ${
        isLowConfidence ? 'border-l-4 border-l-[var(--warn)]' : ''
      } ${selected ? 'ring-2 ring-[var(--accent)]' : ''}`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            aria-label="Drag to reorder block"
            className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] text-[var(--muted)] hover:text-[var(--text)] cursor-grab active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <input
            type="checkbox"
            aria-label="Select block"
            checked={selected}
            onChange={(e) => toggleSelectBlock(block.id, e.nativeEvent instanceof MouseEvent)}
            className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
          />

          <select
            aria-label="Block type"
            value={block.type}
            onChange={(e) => changeBlockType(block.id, e.target.value as BlockType)}
            className="h-8 rounded-[8px] px-2 text-[12px] font-semibold neu-inset text-[var(--accent)] cursor-pointer"
          >
            {BLOCK_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {isLowConfidence && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-[var(--warn)] text-[11px] font-semibold">
              <AlertCircle className="h-3 w-3" /> Check type
            </span>
          )}

          {block.aiDraft && (
            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-[var(--accent)] text-[11px] font-semibold">
              AI draft
            </span>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            aria-label="Block actions"
            onClick={() => setMenuOpen((v) => !v)}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] neu-raised-1 text-[var(--muted)] cursor-pointer"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 z-20 w-44 rounded-[12px] neu-raised-3 p-1.5 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  duplicateBlock(block.id);
                  setMenuOpen(false);
                }}
                className="flex items-center gap-2 px-2.5 py-2 text-[13px] rounded-[8px] hover:bg-white/60 text-left cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </button>
              {'runs' in block && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      mergeWithNext(block.id);
                      setMenuOpen(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-2 text-[13px] rounded-[8px] hover:bg-white/60 text-left cursor-pointer"
                  >
                    <Merge className="h-3.5 w-3.5" /> Merge with next
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      splitBlock(block.id);
                      setMenuOpen(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-2 text-[13px] rounded-[8px] hover:bg-white/60 text-left cursor-pointer"
                  >
                    <Scissors className="h-3.5 w-3.5" /> Split block
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  deleteBlocks([block.id]);
                  setMenuOpen(false);
                  showToast({
                    message: 'Block deleted.',
                    actionLabel: 'Undo',
                    onAction: undo,
                  });
                }}
                className="flex items-center gap-2 px-2.5 py-2 text-[13px] rounded-[8px] hover:bg-red-50 text-[var(--danger)] text-left cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Block Body Editor */}
      {(block.type === 'title' ||
        block.type === 'subtitle' ||
        block.type === 'sectionBar' ||
        block.type === 'subHeading' ||
        block.type === 'instruction' ||
        block.type === 'paragraph') && (
        <textarea
          aria-label={`${block.type} text`}
          rows={block.type === 'paragraph' || block.type === 'instruction' ? 2 : 1}
          value={runsToPlainText(block.runs)}
          onChange={(e) =>
            updateBlock(block.id, (b) => {
              if ('runs' in b) b.runs = [{ text: e.target.value, bold: b.type === 'title' || b.type === 'sectionBar' }];
            })
          }
          className={`w-full rounded-[10px] p-2.5 neu-inset text-[14px] text-[var(--text)] resize-y ${
            block.type === 'title' ? 'font-bold text-[16px]' : block.type === 'sectionBar' ? 'font-bold' : ''
          }`}
        />
      )}

      {block.type === 'question' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="Question label"
              value={block.label}
              onChange={(e) =>
                updateBlock(block.id, (b) => {
                  if (b.type === 'question') b.label = e.target.value;
                })
              }
              className="w-20 h-9 rounded-[8px] px-2.5 neu-inset text-[13px] font-bold text-[var(--accent)]"
            />
            <input
              type="number"
              aria-label="Marks"
              placeholder="Marks"
              value={block.marks ?? ''}
              onChange={(e) =>
                updateBlock(block.id, (b) => {
                  if (b.type === 'question') {
                    b.marks = e.target.value === '' ? undefined : Number(e.target.value);
                  }
                })
              }
              className="w-24 h-9 rounded-[8px] px-2.5 neu-inset text-[13px] text-[var(--text)]"
            />
            <span className="text-[12px] text-[var(--muted)]">marks</span>
          </div>
          <textarea
            aria-label="Question text"
            rows={2}
            value={runsToPlainText(block.runs)}
            onChange={(e) =>
              updateBlock(block.id, (b) => {
                if (b.type === 'question') b.runs = [{ text: e.target.value }];
              })
            }
            className="w-full rounded-[10px] p-2.5 neu-inset text-[14px] text-[var(--text)] resize-y"
          />
          {block.children.map((child, idx) =>
            child.type === 'answer' ? (
              <div key={child.id} className="flex items-center gap-2 pl-3 text-[12px] text-[var(--muted)]">
                <span>Answer lines:</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={child.lines ?? 3}
                  onChange={(e) =>
                    updateBlock(block.id, (b) => {
                      if (b.type === 'question') {
                        const c = b.children[idx];
                        if (c && c.type === 'answer') c.lines = Math.max(1, Number(e.target.value));
                      }
                    })
                  }
                  className="w-16 h-8 rounded-[8px] px-2 neu-inset text-[13px] text-[var(--text)]"
                />
              </div>
            ) : null
          )}
        </div>
      )}

      {block.type === 'list' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[12px]">
            <button
              type="button"
              onClick={() =>
                updateBlock(block.id, (b) => {
                  if (b.type === 'list') b.ordered = !b.ordered;
                })
              }
              className="px-2.5 py-1 rounded-[8px] neu-raised-1 font-semibold cursor-pointer"
            >
              {block.ordered ? 'Numbered list' : 'Bulleted list'}
            </button>
          </div>
          <textarea
            aria-label="List items (one per line)"
            rows={Math.max(2, block.items.length)}
            value={block.items.map((it) => runsToPlainText(it.runs)).join('\n')}
            onChange={(e) =>
              updateBlock(block.id, (b) => {
                if (b.type === 'list') {
                  b.items = e.target.value.split('\n').map((line, i) => ({
                    label: b.ordered ? `${i + 1}.` : '•',
                    runs: [{ text: line }],
                    level: 0,
                  }));
                }
              })
            }
            className="w-full rounded-[10px] p-2.5 neu-inset text-[14px] text-[var(--text)]"
          />
        </div>
      )}

      {block.type === 'studentDetails' && (
        <input
          type="text"
          aria-label="Student detail fields (comma-separated)"
          value={block.fields.join(', ')}
          onChange={(e) =>
            updateBlock(block.id, (b) => {
              if (b.type === 'studentDetails') {
                b.fields = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
              }
            })
          }
          className="w-full h-10 rounded-[10px] px-3 neu-inset text-[14px] text-[var(--text)]"
        />
      )}

      {block.type === 'box' && (
        <div className="flex flex-col gap-2">
          <select
            aria-label="Box style"
            value={block.variant}
            onChange={(e) =>
              updateBlock(block.id, (b) => {
                if (b.type === 'box') b.variant = e.target.value as BoxVariant;
              })
            }
            className="w-36 h-8 rounded-[8px] px-2 text-[12px] font-semibold neu-inset"
          >
            <option value="note">Note</option>
            <option value="letter">Letter / Email</option>
            <option value="prompt">Prompt / Situation</option>
            <option value="caution">Caution</option>
            <option value="warning">Warning</option>
          </select>
          <textarea
            aria-label="Box text"
            rows={3}
            value={block.paragraphs.map(runsToPlainText).join('\n')}
            onChange={(e) =>
              updateBlock(block.id, (b) => {
                if (b.type === 'box') {
                  b.paragraphs = e.target.value.split('\n').map((l) => [{ text: l }]);
                }
              })
            }
            className="w-full rounded-[10px] p-2.5 neu-inset text-[14px]"
          />
        </div>
      )}

      {block.type === 'answer' && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Answer area type"
            value={block.kind}
            onChange={(e) =>
              updateBlock(block.id, (b) => {
                if (b.type === 'answer') b.kind = e.target.value as AnswerKind;
              })
            }
            className="h-9 rounded-[8px] px-2.5 text-[13px] neu-inset"
          >
            <option value="lines">Ruled lines</option>
            <option value="blankBox">Blank box</option>
            <option value="drawing">Drawing box</option>
            <option value="blanks">Fill-in blanks</option>
            <option value="mcq">MCQ options</option>
          </select>
          {block.kind === 'lines' ? (
            <label className="flex items-center gap-2 text-[13px]">
              Lines:
              <input
                type="number"
                min={1}
                max={30}
                value={block.lines ?? 3}
                onChange={(e) =>
                  updateBlock(block.id, (b) => {
                    if (b.type === 'answer') b.lines = Math.max(1, Number(e.target.value));
                  })
                }
                className="w-16 h-9 rounded-[8px] px-2 neu-inset"
              />
            </label>
          ) : (
            <label className="flex items-center gap-2 text-[13px]">
              Height (mm):
              <input
                type="number"
                min={15}
                max={160}
                value={block.heightMm ?? 35}
                onChange={(e) =>
                  updateBlock(block.id, (b) => {
                    if (b.type === 'answer') b.heightMm = Math.max(15, Number(e.target.value));
                  })
                }
                className="w-20 h-9 rounded-[8px] px-2 neu-inset"
              />
            </label>
          )}
        </div>
      )}

      {block.type === 'table' && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                {block.header.map((h, colIdx) => (
                  <th key={colIdx} className="border border-[var(--line)]/40 p-1 bg-white/60">
                    <input
                      type="text"
                      value={h}
                      onChange={(e) =>
                        updateBlock(block.id, (b) => {
                          if (b.type === 'table') b.header[colIdx] = e.target.value;
                        })
                      }
                      className="w-full bg-transparent font-semibold px-1"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="border border-[var(--line)]/30 p-1">
                      <input
                        type="text"
                        value={cell.paragraphs.map(runsToPlainText).join(' ')}
                        onChange={(e) =>
                          updateBlock(block.id, (b) => {
                            if (b.type === 'table' && b.rows[rIdx]?.[cIdx]) {
                              b.rows[rIdx]![cIdx]!.paragraphs = [[{ text: e.target.value }]];
                            }
                          })
                        }
                        className="w-full bg-transparent px-1"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() =>
              updateBlock(block.id, (b) => {
                if (b.type === 'table') {
                  b.rows.push(b.header.map(() => ({ paragraphs: [[{ text: '' }]] })));
                }
              })
            }
            className="mt-2 text-[12px] font-semibold text-[var(--accent)] cursor-pointer"
          >
            + Add row
          </button>
        </div>
      )}

      {(block.type === 'image' || block.type === 'diagram') && (
        <div className="flex flex-col gap-2">
          {block.assetId && assets[block.assetId] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={assets[block.assetId]!.dataUrl}
              alt={block.caption || 'Figure'}
              className="max-h-48 object-contain rounded-[10px] bg-white p-2 border border-[var(--line)]/25"
            />
          ) : (
            <span className="text-[12px] text-[var(--muted)]">
              No image attached yet — use Diagram Studio to generate or label a figure.
            </span>
          )}
          <input
            type="text"
            placeholder="Figure caption"
            value={block.caption ?? ''}
            onChange={(e) =>
              updateBlock(block.id, (b) => {
                if (b.type === 'image' || b.type === 'diagram') b.caption = e.target.value;
              })
            }
            className="w-full h-9 rounded-[8px] px-2.5 neu-inset text-[13px]"
          />
        </div>
      )}

      {block.type === 'pageBreak' && (
        <div className="text-center text-[12px] font-semibold uppercase tracking-widest text-[var(--muted)] py-1 border-t border-b border-dashed border-[var(--line)]">
          Page Break
        </div>
      )}
    </div>
  );
}
