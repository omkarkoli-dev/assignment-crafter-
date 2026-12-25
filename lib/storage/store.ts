'use client';

import { create } from 'zustand';
import { produce } from 'immer';
import type {
  Asset,
  AssignmentDoc,
  Block,
  BlockType,
  Mode,
  Theme,
  WarningItem,
} from '../model/types';
import { runSmartWarnings, blockToPlainText } from '../parse/warnings';
import { saveProject } from './db';

const MAX_HISTORY = 50;

export interface EditorState {
  doc: AssignmentDoc | null;
  warnings: WarningItem[];
  dismissedWarningIds: string[];
  selectedBlockIds: string[];
  past: AssignmentDoc[];
  future: AssignmentDoc[];
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt: number | null;

  // Ephemeral in-memory Gemini key (never persisted unless user opts in with passcode)
  sessionApiKey: string;
  selectedModel: string;

  setSessionApiKey: (key: string) => void;
  setSelectedModel: (model: string) => void;

  loadDoc: (doc: AssignmentDoc) => void;
  updateDoc: (updater: (draft: AssignmentDoc) => void, recordHistory?: boolean) => void;
  setMode: (mode: Mode) => void;
  setTheme: (theme: Theme) => void;
  addBlock: (block: Block, afterIndex?: number) => void;
  updateBlock: (blockId: string, updater: (block: Block) => void) => void;
  changeBlockType: (blockId: string, newType: BlockType) => void;
  deleteBlocks: (blockIds: string[]) => void;
  duplicateBlock: (blockId: string) => void;
  mergeWithNext: (blockId: string) => void;
  splitBlock: (blockId: string) => void;
  reorderBlocks: (activeId: string, overId: string) => void;
  findAndReplace: (find: string, replace: string) => number;
  addAsset: (asset: Asset) => void;

  toggleSelectBlock: (blockId: string, multi?: boolean) => void;
  clearSelection: () => void;
  dismissWarning: (warningId: string) => void;
  applyWarningFix: (warning: WarningItem) => void;

  undo: () => void;
  redo: () => void;
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutosave(
  doc: AssignmentDoc,
  set: (partial: Partial<EditorState>) => void
) {
  set({ saveStatus: 'saving' });
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(async () => {
    try {
      await saveProject(doc);
      set({ saveStatus: 'saved', lastSavedAt: Date.now() });
    } catch {
      set({ saveStatus: 'error' });
    }
  }, 800);
}

function convertBlockToType(block: Block, newType: BlockType): Block {
  const plain = blockToPlainText(block).trim();
  const base = {
    id: block.id,
    source: block.source ? { ...block.source, confidence: 1 } : undefined,
    pageBreakBefore: block.pageBreakBefore,
    keepWithNext: block.keepWithNext,
  };

  switch (newType) {
    case 'title':
    case 'subtitle':
    case 'sectionBar':
    case 'subHeading':
    case 'instruction':
    case 'paragraph':
      return { ...base, type: newType, runs: [{ text: plain }] };
    case 'question':
      return { ...base, type: 'question', label: 'Q.1', runs: [{ text: plain }], children: [] };
    case 'list':
      return {
        ...base,
        type: 'list',
        ordered: false,
        items: plain
          .split('\n')
          .filter(Boolean)
          .map((t) => ({ runs: [{ text: t }], level: 0 as const })),
      };
    case 'studentDetails':
      return {
        ...base,
        type: 'studentDetails',
        fields: plain ? plain.split(/[,|]/).map((s) => s.trim()).filter(Boolean) : ['Name', 'Roll No.', 'Date'],
      };
    case 'table':
      return {
        ...base,
        type: 'table',
        widths: [50, 50],
        header: ['Column 1', 'Column 2'],
        rows: [[{ paragraphs: [[{ text: plain }]] }, { paragraphs: [[{ text: '' }]] }]],
        repeatHeader: true,
      };
    case 'box':
      return {
        ...base,
        type: 'box',
        variant: 'note',
        paragraphs: [[{ text: plain }]],
      };
    case 'answer':
      return { ...base, type: 'answer', kind: 'lines', lines: 3 };
    case 'image':
    case 'diagram':
      return { ...base, type: newType, assetId: '', widthMm: 120, caption: plain };
    case 'pageBreak':
      return { ...base, type: 'pageBreak' };
  }
}

export const useEditorStore = create<EditorState>((set, get) => ({
  doc: null,
  warnings: [],
  dismissedWarningIds: [],
  selectedBlockIds: [],
  past: [],
  future: [],
  saveStatus: 'idle',
  lastSavedAt: null,
  sessionApiKey: '',
  selectedModel: 'gemini-3.8-flash',

  setSessionApiKey: (key) => set({ sessionApiKey: key }),
  setSelectedModel: (model) => set({ selectedModel: model }),

  loadDoc: (doc) => {
    const warnings = runSmartWarnings(doc);
    set({
      doc,
      warnings,
      dismissedWarningIds: [],
      selectedBlockIds: [],
      past: [],
      future: [],
      saveStatus: 'saved',
      lastSavedAt: Date.now(),
    });
  },

  updateDoc: (updater, recordHistory = true) => {
    const current = get().doc;
    if (!current) return;
    const next = produce(current, updater);
    const warnings = runSmartWarnings(next);
    const past = recordHistory
      ? [...get().past.slice(-(MAX_HISTORY - 1)), current]
      : get().past;
    set({
      doc: next,
      warnings,
      past,
      future: recordHistory ? [] : get().future,
    });
    scheduleAutosave(next, set);
  },

  setMode: (mode) => {
    get().updateDoc((draft) => {
      draft.mode = mode;
    });
  },

  setTheme: (theme) => {
    get().updateDoc((draft) => {
      draft.theme = structuredClone(theme);
    });
  },

  addBlock: (block, afterIndex) => {
    get().updateDoc((draft) => {
      if (afterIndex === undefined || afterIndex < 0 || afterIndex >= draft.blocks.length) {
        draft.blocks.push(block);
      } else {
        draft.blocks.splice(afterIndex + 1, 0, block);
      }
    });
  },

  updateBlock: (blockId, updater) => {
    get().updateDoc((draft) => {
      const target = draft.blocks.find((b) => b.id === blockId);
      if (target) updater(target);
    });
  },

  changeBlockType: (blockId, newType) => {
    get().updateDoc((draft) => {
      const idx = draft.blocks.findIndex((b) => b.id === blockId);
      if (idx !== -1 && draft.blocks[idx]) {
        draft.blocks[idx] = convertBlockToType(draft.blocks[idx]!, newType);
      }
    });
  },

  deleteBlocks: (blockIds) => {
    const idSet = new Set(blockIds);
    get().updateDoc((draft) => {
      draft.blocks = draft.blocks.filter((b) => !idSet.has(b.id));
    });
    set({ selectedBlockIds: [] });
  },

  duplicateBlock: (blockId) => {
    get().updateDoc((draft) => {
      const idx = draft.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1 || !draft.blocks[idx]) return;
      const clone = structuredClone(draft.blocks[idx]!);
      clone.id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      draft.blocks.splice(idx + 1, 0, clone);
    });
  },

  mergeWithNext: (blockId) => {
    get().updateDoc((draft) => {
      const idx = draft.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1 || idx >= draft.blocks.length - 1) return;
      const cur = draft.blocks[idx]!;
      const nxt = draft.blocks[idx + 1]!;
      if ('runs' in cur && 'runs' in nxt) {
        cur.runs.push({ text: ' ' }, ...nxt.runs);
        draft.blocks.splice(idx + 1, 1);
      }
    });
  },

  splitBlock: (blockId) => {
    get().updateDoc((draft) => {
      const idx = draft.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return;
      const cur = draft.blocks[idx]!;
      if ('runs' in cur && cur.type !== 'question') {
        const full = cur.runs.map((r) => r.text).join('');
        const mid = Math.floor(full.length / 2);
        const splitPos = full.indexOf(' ', mid);
        if (splitPos > 0) {
          cur.runs = [{ text: full.slice(0, splitPos).trim() }];
          draft.blocks.splice(idx + 1, 0, {
            id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: cur.type,
            runs: [{ text: full.slice(splitPos).trim() }],
          });
        }
      }
    });
  },

  reorderBlocks: (activeId, overId) => {
    if (activeId === overId) return;
    get().updateDoc((draft) => {
      const oldIdx = draft.blocks.findIndex((b) => b.id === activeId);
      const newIdx = draft.blocks.findIndex((b) => b.id === overId);
      if (oldIdx === -1 || newIdx === -1) return;
      const [moved] = draft.blocks.splice(oldIdx, 1);
      if (moved) draft.blocks.splice(newIdx, 0, moved);
    });
  },

  findAndReplace: (find, replace) => {
    if (!find) return 0;
    let count = 0;
    get().updateDoc((draft) => {
      const replaceInRuns = (runs: { text: string }[]) => {
        for (const r of runs) {
          if (r.text.includes(find)) {
            const parts = r.text.split(find);
            count += parts.length - 1;
            r.text = parts.join(replace);
          }
        }
      };
      for (const b of draft.blocks) {
        if ('runs' in b) replaceInRuns(b.runs);
        if (b.type === 'box') b.paragraphs.forEach(replaceInRuns);
        if (b.type === 'list') b.items.forEach((it) => replaceInRuns(it.runs));
      }
    });
    return count;
  },

  addAsset: (asset) => {
    get().updateDoc((draft) => {
      draft.assets[asset.id] = asset;
    }, false);
  },

  toggleSelectBlock: (blockId, multi = false) => {
    set((state) => {
      if (!multi) {
        return { selectedBlockIds: state.selectedBlockIds.includes(blockId) ? [] : [blockId] };
      }
      const exists = state.selectedBlockIds.includes(blockId);
      return {
        selectedBlockIds: exists
          ? state.selectedBlockIds.filter((id) => id !== blockId)
          : [...state.selectedBlockIds, blockId],
      };
    });
  },

  clearSelection: () => set({ selectedBlockIds: [] }),

  dismissWarning: (warningId) => {
    set((state) => ({
      dismissedWarningIds: [...state.dismissedWarningIds, warningId],
    }));
  },

  applyWarningFix: (warning) => {
    if (warning.code === 'DUPLICATE_QUESTION_NUMBER' || warning.code === 'SKIPPED_QUESTION_NUMBER') {
      get().updateDoc((draft) => {
        let qNum = 1;
        for (const b of draft.blocks) {
          if (b.type === 'question') {
            b.label = `Q.${qNum++}`;
          }
        }
      });
    } else if (warning.code === 'DUPLICATE_TABLE_ROW' && warning.blockId) {
      get().updateDoc((draft) => {
        const tbl = draft.blocks.find((b) => b.id === warning.blockId);
        if (tbl && tbl.type === 'table') {
          const seen = new Set<string>();
          tbl.rows = tbl.rows.filter((row) => {
            const sig = row
              .map((c) => c.paragraphs.map((p) => p.map((r) => r.text).join('')).join(' ').trim().toLowerCase())
              .join('||');
            if (seen.has(sig)) return false;
            seen.add(sig);
            return true;
          });
        }
      });
    }
  },

  undo: () => {
    const { past, doc, future } = get();
    if (!doc || past.length === 0) return;
    const previous = past[past.length - 1]!;
    const warnings = runSmartWarnings(previous);
    set({
      doc: previous,
      warnings,
      past: past.slice(0, -1),
      future: [doc, ...future.slice(0, MAX_HISTORY - 1)],
    });
    scheduleAutosave(previous, set);
  },

  redo: () => {
    const { past, doc, future } = get();
    if (!doc || future.length === 0) return;
    const next = future[0]!;
    const warnings = runSmartWarnings(next);
    set({
      doc: next,
      warnings,
      past: [...past, doc],
      future: future.slice(1),
    });
    scheduleAutosave(next, set);
  },
}));
