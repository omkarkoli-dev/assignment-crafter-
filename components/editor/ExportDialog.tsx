'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileJson, Printer, Share2 } from 'lucide-react';
import { buildDocxBlob } from '@/lib/render/docxBuilder';
import { buildPdfBlob, containsDevanagari } from '@/lib/render/pdfBuilder';
import { downloadProjectFile, triggerFileDownload } from '@/lib/storage/backup';
import { useEditorStore } from '@/lib/storage/store';
import { Button, Dialog, TextField, useToast } from '@/components/ui';

export interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const doc = useEditorStore((s) => s.doc);
  const warnings = useEditorStore((s) => s.warnings);
  const dismissed = useEditorStore((s) => s.dismissedWarningIds);
  const { showToast } = useToast();

  const [fileName, setFileName] = useState(
    (doc?.meta.title || 'AssignCraft_Assignment').replace(/[^a-z0-9\-_]+/gi, '_')
  );
  const [busy, setBusy] = useState<'docx' | 'pdf' | 'both' | null>(null);

  if (!doc) return null;

  const activeWarnings = warnings.filter((w) => !dismissed.includes(w.id));
  const hasDevanagari = containsDevanagari(doc);

  const exportDocx = async () => {
    setBusy('docx');
    try {
      const blob = await buildDocxBlob(doc);
      triggerFileDownload(blob, `${fileName || 'assignment'}.docx`);
      showToast({ message: 'DOCX downloaded.' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'DOCX export failed.',
        tone: 'danger',
      });
    } finally {
      setBusy(null);
    }
  };

  const exportPdf = async () => {
    setBusy('pdf');
    try {
      const blob = await buildPdfBlob(doc);
      triggerFileDownload(blob, `${fileName || 'assignment'}.pdf`);
      showToast({ message: 'PDF downloaded.' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'PDF export failed.',
        tone: 'danger',
      });
    } finally {
      setBusy(null);
    }
  };

  const exportBoth = async () => {
    setBusy('both');
    try {
      const [docxBlob, pdfBlob] = await Promise.all([buildDocxBlob(doc), buildPdfBlob(doc)]);
      triggerFileDownload(docxBlob, `${fileName || 'assignment'}.docx`);
      triggerFileDownload(pdfBlob, `${fileName || 'assignment'}.pdf`);
      showToast({ message: 'DOCX and PDF downloaded.' });
    } finally {
      setBusy(null);
    }
  };

  const sharePdf = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      const blob = await buildPdfBlob(doc);
      const file = new File([blob], `${fileName || 'assignment'}.pdf`, { type: 'application/pdf' });
      await navigator.share({ title: doc.meta.title, files: [file] });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Export Assignment">
      <div className="p-3.5 rounded-[14px] neu-inset flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-[13px] font-bold">
          {activeWarnings.length === 0 ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
              Pre-export check passed (0 warnings)
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 text-[var(--warn)]" />
              {activeWarnings.length} active warning{activeWarnings.length === 1 ? '' : 's'} remaining
            </>
          )}
        </div>
        <span className="text-[12px] text-[var(--muted)]">
          Mode: <strong className="capitalize">{doc.mode}</strong> · Page: {doc.theme.page.size}{' '}
          {doc.theme.page.orientation} · {doc.blocks.length} blocks
        </span>
      </div>

      {hasDevanagari && (
        <div className="p-3 rounded-[12px] bg-blue-50 border border-blue-200 text-[12px] text-[var(--text)]">
          Devanagari (Marathi/Hindi) text detected. If complex conjuncts look off in PDF, use{' '}
          <strong>Print / Save as PDF</strong> below for native browser text shaping.
        </div>
      )}

      <TextField
        label="File name"
        value={fileName}
        onChange={(e) => setFileName(e.target.value)}
        helpText="Extensions (.docx, .pdf, .acraft.json) are added automatically."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Button
          variant="primary"
          loading={busy === 'docx'}
          icon={<Download className="h-4 w-4" />}
          onClick={() => void exportDocx()}
        >
          Download DOCX
        </Button>
        <Button
          variant="primary"
          loading={busy === 'pdf'}
          icon={<Download className="h-4 w-4" />}
          onClick={() => void exportPdf()}
        >
          Download PDF
        </Button>
        <Button
          variant="secondary"
          loading={busy === 'both'}
          icon={<Download className="h-4 w-4" />}
          onClick={() => void exportBoth()}
        >
          Download Both
        </Button>
        <Button
          variant="secondary"
          icon={<FileJson className="h-4 w-4" />}
          onClick={() => downloadProjectFile(doc)}
        >
          Save .acraft.json
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]/20">
        <Button
          variant="quiet"
          icon={<Printer className="h-4 w-4" />}
          onClick={() => window.print()}
        >
          Print / Save as PDF
        </Button>
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button
            variant="quiet"
            icon={<Share2 className="h-4 w-4" />}
            onClick={() => void sharePdf()}
          >
            Share on device
          </Button>
        )}
      </div>
    </Dialog>
  );
}
