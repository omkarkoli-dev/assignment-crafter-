'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Edit3, Eye, Palette, Plus } from 'lucide-react';
import { createBlankWorksheet } from '@/lib/model/sampleAssignments';
import { getProject, saveProject } from '@/lib/storage/db';
import { useEditorStore } from '@/lib/storage/store';
import {
  AiPanel,
  BlockEditor,
  CommandMenu,
  createEmptyBlock,
  DesignDrawer,
  DiagramStudio,
  ExportDialog,
  OutlineRail,
  PdfPreviewPane,
  TopBar,
  WarningsPanel,
} from '@/components/editor';
import { Button } from '@/components/ui';

type MobileTab = 'edit' | 'preview' | 'design';

function EditorWorkspace() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('id');

  const doc = useEditorStore((s) => s.doc);
  const loadDoc = useEditorStore((s) => s.loadDoc);
  const addBlock = useEditorStore((s) => s.addBlock);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const [loading, setLoading] = useState(true);
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [designOpen, setDesignOpen] = useState(false);
  const [diagramsOpen, setDiagramsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [showTabletPreview, setShowTabletPreview] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('edit');

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (projectId) {
        const record = await getProject(projectId);
        if (record && mounted) {
          loadDoc(record.doc);
          setLoading(false);
          return;
        }
      }
      const blank = createBlankWorksheet(projectId || `proj-${Date.now()}`);
      await saveProject(blank);
      if (mounted) {
        loadDoc(blank);
        setLoading(false);
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [projectId, loadDoc]);

  // Global keyboard shortcuts: Ctrl+Z, Ctrl+Shift+Z, Ctrl+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
          undo();
        }
      } else if (e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  const jumpToBlock = (blockId: string) => {
    setMobileTab('edit');
    setTimeout(() => {
      document.getElementById(`block-${blockId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  if (loading || !doc) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[15px] text-[var(--muted)]">
        Loading assignment…
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <TopBar
        onOpenWarnings={() => setWarningsOpen(true)}
        onOpenDesign={() => setDesignOpen(true)}
        onOpenAi={() => setAiOpen(true)}
        onOpenExport={() => setExportOpen(true)}
      />

      {/* Tablet preview toggle bar (900px–1279px) */}
      <div className="no-print hidden lg:flex xl:hidden items-center justify-end px-4 py-1.5 border-b border-[var(--line)]/15">
        <Button
          variant="quiet"
          onClick={() => setShowTabletPreview((v) => !v)}
          className="min-h-[34px] text-[12px]"
        >
          {showTabletPreview ? 'Hide PDF preview' : 'Show PDF preview'}
        </Button>
      </div>

      {/* Main 3-column desktop / 2-column tablet / 1-column mobile workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Outline Rail (desktop & tablet) */}
        <div className="hidden lg:flex">
          <OutlineRail
            onOpenDesign={() => setDesignOpen(true)}
            onOpenDiagrams={() => setDiagramsOpen(true)}
            onOpenAi={() => setAiOpen(true)}
            onJumpToBlock={jumpToBlock}
          />
        </div>

        {/* Centre Block Editor */}
        <div
          className={`flex-1 flex min-w-0 ${
            mobileTab !== 'edit' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <BlockEditor />
        </div>

        {/* Right Live PDF Preview */}
        <div
          className={`${
            mobileTab === 'preview'
              ? 'flex flex-1 lg:flex-none'
              : showTabletPreview
              ? 'hidden lg:flex'
              : 'hidden xl:flex'
          }`}
        >
          <PdfPreviewPane />
        </div>
      </div>

      {/* Mobile Floating Add Block Button + Bottom Tabs */}
      <div className="no-print lg:hidden">
        {mobileTab === 'edit' && (
          <button
            type="button"
            aria-label="Add block"
            onClick={() => addBlock(createEmptyBlock('question'))}
            className="fixed right-4 bottom-20 z-20 h-12 px-4 rounded-full bg-[var(--accent)] text-white shadow-lg flex items-center gap-1.5 text-[13px] font-bold cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add block
          </button>
        )}

        <nav
          aria-label="Mobile workspace tabs"
          className="grid grid-cols-3 border-t border-[var(--line)]/25 bg-[var(--bg)] p-1.5 gap-1.5"
        >
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`min-h-[44px] rounded-[10px] flex items-center justify-center gap-1.5 text-[13px] font-semibold cursor-pointer ${
              mobileTab === 'edit' ? 'neu-inset text-[var(--accent)]' : 'neu-raised-1'
            }`}
          >
            <Edit3 className="h-4 w-4" /> Edit
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`min-h-[44px] rounded-[10px] flex items-center justify-center gap-1.5 text-[13px] font-semibold cursor-pointer ${
              mobileTab === 'preview' ? 'neu-inset text-[var(--accent)]' : 'neu-raised-1'
            }`}
          >
            <Eye className="h-4 w-4" /> Preview
          </button>
          <button
            type="button"
            onClick={() => setDesignOpen(true)}
            className="min-h-[44px] rounded-[10px] neu-raised-1 flex items-center justify-center gap-1.5 text-[13px] font-semibold cursor-pointer"
          >
            <Palette className="h-4 w-4" /> Design
          </button>
        </nav>
      </div>

      {/* Drawers & Dialogs */}
      <WarningsPanel
        open={warningsOpen}
        onClose={() => setWarningsOpen(false)}
        onJumpToBlock={jumpToBlock}
      />
      <DesignDrawer open={designOpen} onClose={() => setDesignOpen(false)} />
      <DiagramStudio open={diagramsOpen} onClose={() => setDiagramsOpen(false)} />
      <AiPanel open={aiOpen} onClose={() => setAiOpen(false)} />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
      <CommandMenu
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        commands={[
          { id: 'add-q', label: 'Add Question block', onRun: () => addBlock(createEmptyBlock('question')) },
          { id: 'add-sec', label: 'Add Section bar', onRun: () => addBlock(createEmptyBlock('sectionBar')) },
          { id: 'add-tbl', label: 'Add Table', onRun: () => addBlock(createEmptyBlock('table')) },
          { id: 'open-design', label: 'Open Design & Theme drawer', onRun: () => setDesignOpen(true) },
          { id: 'open-diag', label: 'Open Diagram Studio', onRun: () => setDiagramsOpen(true) },
          { id: 'open-warn', label: 'Open Smart Checks / Warnings', onRun: () => setWarningsOpen(true) },
          { id: 'open-export', label: 'Export DOCX / PDF', onRun: () => setExportOpen(true) },
          { id: 'undo', label: 'Undo', shortcut: 'Ctrl+Z', onRun: undo },
          { id: 'redo', label: 'Redo', shortcut: 'Ctrl+Shift+Z', onRun: redo },
        ]}
      />
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-[var(--muted)]">
          <span>Opening editor…</span>
          <Link href="/" className="text-[var(--accent)] font-semibold">
            Back to Home
          </Link>
        </div>
      }
    >
      <EditorWorkspace />
    </Suspense>
  );
}
