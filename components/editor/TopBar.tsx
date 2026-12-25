'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Palette,
  Redo2,
  Sparkles,
  Undo2,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useEditorStore } from '@/lib/storage/store';
import { usePwa } from '@/components/pwa/PwaProvider';
import { Button, IconButton } from '@/components/ui';

export interface TopBarProps {
  onOpenWarnings: () => void;
  onOpenDesign: () => void;
  onOpenAi: () => void;
  onOpenExport: () => void;
}

export function TopBar({
  onOpenWarnings,
  onOpenDesign,
  onOpenAi,
  onOpenExport,
}: TopBarProps) {
  const doc = useEditorStore((s) => s.doc);
  const warnings = useEditorStore((s) => s.warnings);
  const dismissed = useEditorStore((s) => s.dismissedWarningIds);
  const past = useEditorStore((s) => s.past);
  const future = useEditorStore((s) => s.future);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const updateDoc = useEditorStore((s) => s.updateDoc);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const { isOffline } = usePwa();

  const activeWarnings = warnings.filter((w) => !dismissed.includes(w.id));

  if (!doc) return null;

  return (
    <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[var(--bg)] border-b border-[var(--line)]/25">
      <div className="flex items-center gap-2 min-w-0">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[10px] neu-raised-1 text-[14px] font-semibold text-[var(--text)] no-underline shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Home</span>
        </Link>

        <div className="flex flex-col min-w-0">
          <input
            type="text"
            aria-label="Assignment title"
            value={doc.meta.title}
            onChange={(e) =>
              updateDoc((draft) => {
                draft.meta.title = e.target.value;
              })
            }
            className="bg-transparent text-[15px] sm:text-[16px] font-bold text-[var(--text)] truncate border-none focus:outline-none focus:bg-white/60 rounded px-1.5 py-0.5 max-w-[180px] sm:max-w-[300px]"
          />
          <span className="flex items-center gap-1 px-1.5 text-[11px] text-[var(--muted)]">
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" /> Saving…
              </>
            ) : saveStatus === 'error' ? (
              <span className="text-[var(--danger)]">Save failed</span>
            ) : (
              <>
                <CheckCircle2 className="h-3 w-3 text-[var(--success)]" /> Saved on device
              </>
            )}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-1.5">
          <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={past.length === 0}>
            <Undo2 className="h-4 w-4" />
          </IconButton>
          <IconButton label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={future.length === 0}>
            <Redo2 className="h-4 w-4" />
          </IconButton>
        </div>

        <Button
          variant="secondary"
          onClick={onOpenWarnings}
          icon={
            <AlertTriangle
              className={`h-4 w-4 ${
                activeWarnings.length > 0 ? 'text-[var(--warn)]' : 'text-[var(--success)]'
              }`}
            />
          }
          className="hidden sm:inline-flex"
        >
          {activeWarnings.length} {activeWarnings.length === 1 ? 'warning' : 'warnings'}
        </Button>

        <IconButton
          label={isOffline ? 'AI helper (Needs internet)' : 'AI helper'}
          onClick={onOpenAi}
          disabled={isOffline}
          className="hidden sm:inline-flex"
        >
          <Sparkles className="h-4 w-4" />
        </IconButton>

        <IconButton label="Design & Theme" onClick={onOpenDesign} className="hidden sm:inline-flex">
          <Palette className="h-4 w-4" />
        </IconButton>

        <Button variant="primary" onClick={onOpenExport} icon={<Download className="h-4 w-4" />}>
          Export
        </Button>
      </div>
    </header>
  );
}
