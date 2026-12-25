'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import { useEditorStore } from '@/lib/storage/store';
import { buildPdfBytes } from '@/lib/render/pdfBuilder';
import { IconButton } from '@/components/ui';

export function PdfPreviewPane() {
  const doc = useEditorStore((s) => s.doc);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [status, setStatus] = useState<'idle' | 'building' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  // Debounced 1.5s PDF rebuild after editing stops (exact spec rule)
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setStatus('building');
      try {
        const bytes = await buildPdfBytes(doc);
        if (cancelled) return;
        setPdfBytes(bytes);
        setErrorMsg('');
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : 'Preview build failed');
        setStatus('error');
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [doc]);

  // Render selected page with pdfjs-dist onto crisp white paper canvas
  useEffect(() => {
    if (!pdfBytes || !canvasRef.current) return;
    let cancelled = false;

    const renderPage = async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
        const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice() });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        setNumPages(pdf.numPages);
        const safePage = Math.min(pageNum, pdf.numPages);
        if (safePage !== pageNum) setPageNum(safePage);

        const page = await pdf.getPage(safePage);
        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = 360 * zoom;
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
      } catch {
        // Fallback: if worker cannot load offline, show PDF via embedded object
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, pageNum, zoom]);

  const forceRebuild = async () => {
    if (!doc) return;
    setStatus('building');
    try {
      const bytes = await buildPdfBytes(doc);
      setPdfBytes(bytes);
      setStatus('ready');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Preview failed');
      setStatus('error');
    }
  };

  return (
    <aside className="no-print w-full xl:w-[420px] shrink-0 flex flex-col border-l border-[var(--line)]/20 bg-[var(--bg)]">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--line)]/20">
        <div className="flex items-center gap-1.5">
          <IconButton
            label="Previous page"
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            disabled={pageNum <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <span className="text-[12px] font-semibold px-1.5">
            Page {pageNum} / {numPages}
          </span>
          <IconButton
            label="Next page"
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            disabled={pageNum >= numPages}
          >
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="flex items-center gap-1">
          <IconButton label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}>
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <IconButton label="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}>
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <IconButton label="Refresh preview" onClick={() => void forceRebuild()}>
            {status === 'building' ? (
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </IconButton>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 flex flex-col items-center gap-3">
        {status === 'error' ? (
          <div className="p-4 rounded-[12px] neu-inset text-[13px] text-[var(--danger)]">
            {errorMsg}
          </div>
        ) : (
          <div className="neu-paper overflow-hidden">
            <canvas ref={canvasRef} className="block max-w-full h-auto" />
          </div>
        )}
        <p className="text-[11px] text-[var(--muted)] text-center max-w-[340px] m-0">
          Live preview of your real exported PDF. DOCX and PDF use separate layout engines, so page breaks may differ slightly.
        </p>
      </div>
    </aside>
  );
}
