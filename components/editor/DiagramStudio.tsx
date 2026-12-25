'use client';

import React, { useEffect, useState } from 'react';
import {
  DIAGRAM_TEMPLATES,
  renderMermaidSvg,
  svgToPngDataUrl,
  type DiagramTemplateId,
} from '@/lib/diagrams/mermaidHelper';
import { buildLabelTableBlock, renderLabelledFigurePng } from '@/lib/diagrams/labelFigure';
import type { Label } from '@/lib/model/types';
import { useEditorStore } from '@/lib/storage/store';
import { Button, Dialog, SegmentedControl, Switch, TextField, useToast } from '@/components/ui';

export interface DiagramStudioProps {
  open: boolean;
  onClose: () => void;
}

export function DiagramStudio({ open, onClose }: DiagramStudioProps) {
  const addAsset = useEditorStore((s) => s.addAsset);
  const addBlock = useEditorStore((s) => s.addBlock);
  const { showToast } = useToast();

  const [studioMode, setStudioMode] = useState<'mermaid' | 'labelled'>('mermaid');

  // Mermaid tab state
  const [templateId, setTemplateId] = useState<DiagramTemplateId>('flowchart');
  const [nodesText, setNodesText] = useState('Start\nInput Data\nProcess\nOutput Result');
  const [mermaidSource, setMermaidSource] = useState(
    DIAGRAM_TEMPLATES[0]!.toMermaid(DIAGRAM_TEMPLATES[0]!.defaultNodes)
  );
  const [lastGoodSvg, setLastGoodSvg] = useState<string>('');
  const [syntaxError, setSyntaxError] = useState<string>('');
  const [caption, setCaption] = useState('Figure 1: Process Flow');

  // Labelled figure tab state
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string>('');
  const [labels, setLabels] = useState<Label[]>([]);
  const [practiceMode, setPracticeMode] = useState(false);
  const [includeTable, setIncludeTable] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || studioMode !== 'mermaid') return;
    let active = true;
    const t = setTimeout(async () => {
      try {
        const svg = await renderMermaidSvg(mermaidSource);
        if (active) {
          setLastGoodSvg(svg);
          setSyntaxError('');
        }
      } catch (err) {
        if (active) {
          setSyntaxError(err instanceof Error ? err.message : 'Syntax error in Mermaid diagram');
        }
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [mermaidSource, open, studioMode]);

  const applyTemplate = (id: DiagramTemplateId) => {
    setTemplateId(id);
    const tpl = DIAGRAM_TEMPLATES.find((t) => t.id === id) ?? DIAGRAM_TEMPLATES[0]!;
    setNodesText(tpl.defaultNodes.join('\n'));
    setMermaidSource(tpl.toMermaid(tpl.defaultNodes));
  };

  const handleNodesChange = (text: string) => {
    setNodesText(text);
    const tpl = DIAGRAM_TEMPLATES.find((t) => t.id === templateId) ?? DIAGRAM_TEMPLATES[0]!;
    setMermaidSource(tpl.toMermaid(text.split('\n')));
  };

  const handleInsertMermaid = async () => {
    if (!lastGoodSvg) return;
    setSaving(true);
    try {
      const png = await svgToPngDataUrl(lastGoodSvg, 140);
      const assetId = `asset-mmd-${Date.now()}`;
      addAsset({
        id: assetId,
        mimeType: 'image/png',
        width: png.width,
        height: png.height,
        dataUrl: png.dataUrl,
        name: caption,
      });
      addBlock({
        id: `blk-diag-${Date.now()}`,
        type: 'diagram',
        assetId,
        widthMm: 140,
        caption,
        mermaidSource,
      });
      showToast({ message: 'Diagram inserted into assignment.' });
      onClose();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not export diagram PNG.',
        tone: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        setLabels([]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    setLabels((prev) => [
      ...prev,
      { n: prev.length + 1, x, y, name: `Part ${prev.length + 1}`, description: '' },
    ]);
  };

  const handleInsertLabelled = async () => {
    if (!uploadedDataUrl) return;
    setSaving(true);
    try {
      const png = await renderLabelledFigurePng(uploadedDataUrl, labels, practiceMode);
      const assetId = `asset-fig-${Date.now()}`;
      addAsset({
        id: assetId,
        mimeType: 'image/png',
        width: png.width,
        height: png.height,
        dataUrl: png.dataUrl,
        name: caption,
      });
      addBlock({
        id: `blk-fig-${Date.now()}`,
        type: 'image',
        assetId,
        widthMm: 140,
        caption,
        labels,
        practiceMode,
      });
      if (includeTable && labels.length > 0) {
        addBlock(buildLabelTableBlock(labels, practiceMode));
      }
      showToast({ message: 'Labelled figure inserted.' });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Diagram & Figure Studio" maxWidthClass="max-w-[820px]">
      <SegmentedControl
        ariaLabel="Diagram studio mode"
        value={studioMode}
        onChange={setStudioMode}
        options={[
          { value: 'mermaid', label: 'Flow & Block Diagram' },
          { value: 'labelled', label: 'Labelled Figure & Practice Mode' },
        ]}
      />

      {studioMode === 'mermaid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {DIAGRAM_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => applyTemplate(t.id)}
                  className={`px-3 py-1.5 rounded-[8px] text-[12px] font-semibold cursor-pointer ${
                    templateId === t.id ? 'neu-inset text-[var(--accent)]' : 'neu-raised-1'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Quick nodes (one per line)
              <textarea
                rows={4}
                value={nodesText}
                onChange={(e) => handleNodesChange(e.target.value)}
                className="rounded-[10px] p-2.5 neu-inset text-[13px] font-normal"
              />
            </label>

            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Mermaid source (advanced)
              <textarea
                rows={5}
                value={mermaidSource}
                onChange={(e) => setMermaidSource(e.target.value)}
                className="rounded-[10px] p-2.5 neu-inset text-[12px] font-mono font-normal"
              />
            </label>

            <TextField label="Figure caption" value={caption} onChange={(e) => setCaption(e.target.value)} />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex-1 min-h-[260px] rounded-[14px] neu-paper p-4 flex items-center justify-center overflow-auto">
              {lastGoodSvg ? (
                <div dangerouslySetInnerHTML={{ __html: lastGoodSvg }} />
              ) : (
                <span className="text-[13px] text-[var(--muted)]">Diagram preview</span>
              )}
            </div>
            {syntaxError && (
              <p className="text-[12px] text-[var(--danger)] m-0">
                Syntax error (showing last good version): {syntaxError}
              </p>
            )}
            <Button
              variant="primary"
              loading={saving}
              disabled={!lastGoodSvg}
              onClick={() => void handleInsertMermaid()}
            >
              Insert 300 dpi Diagram
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImageUpload(f);
              }}
              className="text-[13px]"
            />
            <Switch
              label="Practice mode (hide pin names for students)"
              checked={practiceMode}
              onChange={setPracticeMode}
            />
            <Switch
              label="Include component-function table"
              checked={includeTable}
              onChange={setIncludeTable}
            />
          </div>

          {uploadedDataUrl ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                onClick={handleImageClick}
                className="relative rounded-[12px] overflow-hidden border border-[var(--line)] cursor-crosshair bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={uploadedDataUrl} alt="Click to place pins" className="w-full h-auto block" />
                {labels.map((pin) => (
                  <span
                    key={pin.n}
                    style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-[var(--accent)] text-white text-[11px] font-bold flex items-center justify-center border-2 border-white shadow"
                  >
                    {pin.n}
                  </span>
                ))}
              </div>
              <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
                <span className="text-[12px] text-[var(--muted)]">
                  Click anywhere on the image to drop numbered pins.
                </span>
                {labels.map((pin, idx) => (
                  <div key={pin.n} className="flex items-center gap-2">
                    <span className="font-bold text-[12px] w-6">#{pin.n}</span>
                    <input
                      type="text"
                      value={pin.name}
                      onChange={(e) =>
                        setLabels((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p))
                        )
                      }
                      className="flex-1 h-9 rounded-[8px] px-2 neu-inset text-[13px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-[14px] neu-inset text-center text-[13px] text-[var(--muted)]">
              Upload an image (PNG/JPG) to drop numbered pins and create a labelled or practice figure.
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="primary"
              loading={saving}
              disabled={!uploadedDataUrl}
              onClick={() => void handleInsertLabelled()}
            >
              Insert Figure
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
