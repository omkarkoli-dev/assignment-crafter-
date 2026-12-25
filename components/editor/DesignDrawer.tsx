'use client';

import React, { useEffect, useState } from 'react';
import { BUILTIN_THEMES, CLASSIC_ACADEMIC_THEME } from '@/lib/model/defaultTheme';
import type { Theme } from '@/lib/model/types';
import { db } from '@/lib/storage/db';
import { useEditorStore } from '@/lib/storage/store';
import {
  Button,
  ColorPicker,
  Drawer,
  SegmentedControl,
  Slider,
  Switch,
  TextField,
  useToast,
} from '@/components/ui';

type DesignTab = 'theme' | 'page' | 'header' | 'footer' | 'watermark';

export interface DesignDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function DesignDrawer({ open, onClose }: DesignDrawerProps) {
  const doc = useEditorStore((s) => s.doc);
  const updateDoc = useEditorStore((s) => s.updateDoc);
  const setTheme = useEditorStore((s) => s.setTheme);
  const { showToast } = useToast();

  const [tab, setTab] = useState<DesignTab>('theme');
  const [savedThemes, setSavedThemes] = useState<Theme[]>([]);
  const [newThemeName, setNewThemeName] = useState('');

  useEffect(() => {
    if (!open) return;
    void db.themes.toArray().then(setSavedThemes);
  }, [open]);

  if (!doc) return null;
  const theme = doc.theme;

  const updateTheme = (fn: (t: Theme) => void) => {
    updateDoc((draft) => {
      fn(draft.theme);
    });
  };

  const handleSaveTheme = async () => {
    const name = newThemeName.trim() || `${theme.name} Copy`;
    const copy: Theme = {
      ...structuredClone(theme),
      id: `theme-${Date.now()}`,
      name,
    };
    await db.themes.put(copy);
    setSavedThemes((prev) => [...prev, copy]);
    setNewThemeName('');
    showToast({ message: `Saved theme "${name}".` });
  };

  return (
    <Drawer open={open} onClose={onClose} title="Design & Theme">
      <div className="flex flex-wrap gap-1.5">
        {(['theme', 'page', 'header', 'footer', 'watermark'] as DesignTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-2 rounded-[10px] text-[13px] font-semibold capitalize cursor-pointer ${
              tab === t ? 'neu-inset text-[var(--accent)]' : 'neu-raised-1 text-[var(--text)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'theme' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            {[...BUILTIN_THEMES, ...savedThemes].map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setTheme(preset)}
                className={`p-3 rounded-[14px] text-left cursor-pointer flex flex-col gap-2 ${
                  theme.id === preset.id ? 'neu-inset ring-2 ring-[var(--accent)]' : 'neu-raised-1'
                }`}
              >
                <div className="h-12 w-full rounded-[8px] bg-white border border-slate-200 p-2 flex flex-col gap-1">
                  <div className="h-2.5 w-3/4 rounded" style={{ backgroundColor: preset.colors.primary }} />
                  <div className="h-2 w-full rounded" style={{ backgroundColor: preset.colors.tint }} />
                  <div className="h-1 w-full rounded" style={{ backgroundColor: preset.colors.answerLine }} />
                </div>
                <span className="text-[13px] font-bold text-[var(--text)] truncate">{preset.name}</span>
              </button>
            ))}
          </div>

          <ColorPicker
            label="Primary colour (titles, section bars, rules)"
            value={theme.colors.primary}
            onChange={(hex) => updateTheme((t) => { t.colors.primary = hex; })}
          />
          <ColorPicker
            label="Light tint fill (tables, boxes)"
            value={theme.colors.tint}
            onChange={(hex) => updateTheme((t) => { t.colors.tint = hex; })}
            checkContrast={false}
          />

          <div className="flex items-end gap-2 pt-2 border-t border-[var(--line)]/20">
            <TextField
              label="Save current design as theme"
              value={newThemeName}
              onChange={(e) => setNewThemeName(e.target.value)}
              placeholder="e.g. Department Lab Theme"
              className="flex-1"
            />
            <Button variant="primary" onClick={() => void handleSaveTheme()}>
              Save
            </Button>
          </div>
        </div>
      )}

      {tab === 'page' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">Page size</span>
            <SegmentedControl
              ariaLabel="Page size"
              value={theme.page.size}
              onChange={(v) => updateTheme((t) => { t.page.size = v; })}
              options={[
                { value: 'A4', label: 'A4' },
                { value: 'Letter', label: 'Letter' },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">Orientation</span>
            <SegmentedControl
              ariaLabel="Page orientation"
              value={theme.page.orientation}
              onChange={(v) => updateTheme((t) => { t.page.orientation = v; })}
              options={[
                { value: 'portrait', label: 'Portrait' },
                { value: 'landscape', label: 'Landscape' },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">Body font size</span>
            <SegmentedControl
              ariaLabel="Body font size"
              value={String(theme.font.bodyPt)}
              onChange={(v) => updateTheme((t) => { t.font.bodyPt = Number(v); })}
              options={[
                { value: '10', label: '10 pt' },
                { value: '11', label: '11 pt' },
                { value: '12', label: '12 pt' },
              ]}
            />
          </div>

          <Slider
            label="Top margin"
            value={Math.round(theme.page.marginsMm.top)}
            min={10}
            max={40}
            unit=" mm"
            onChange={(v) => updateTheme((t) => { t.page.marginsMm.top = v; })}
          />
          <Slider
            label="Side margins"
            value={Math.round(theme.page.marginsMm.left)}
            min={10}
            max={35}
            unit=" mm"
            onChange={(v) => updateTheme((t) => { t.page.marginsMm.left = v; t.page.marginsMm.right = v; })}
          />
          <Slider
            label="Answer line pitch"
            value={theme.answerPitchMm}
            min={6}
            max={14}
            unit=" mm"
            onChange={(v) => updateTheme((t) => { t.answerPitchMm = v; })}
          />

          <Button
            variant="quiet"
            onClick={() => updateTheme((t) => { t.page = structuredClone(CLASSIC_ACADEMIC_THEME.page); })}
          >
            Reset page defaults
          </Button>
        </div>
      )}

      {tab === 'header' && (
        <div className="flex flex-col gap-3">
          <TextField
            label="Left text"
            value={theme.header.left?.text ?? ''}
            onChange={(e) =>
              updateTheme((t) => {
                t.header.left = { ...(t.header.left ?? {}), text: e.target.value };
              })
            }
          />
          <TextField
            label="Centre text"
            value={theme.header.center?.text ?? ''}
            onChange={(e) =>
              updateTheme((t) => {
                t.header.center = { ...(t.header.center ?? {}), text: e.target.value, bold: true };
              })
            }
          />
          <TextField
            label="Right text"
            value={theme.header.right?.text ?? ''}
            onChange={(e) =>
              updateTheme((t) => {
                t.header.right = { ...(t.header.right ?? {}), text: e.target.value };
              })
            }
          />
          <Switch
            label="Divider rule below header"
            checked={theme.header.rule}
            onChange={(v) => updateTheme((t) => { t.header.rule = v; })}
          />
          <Switch
            label="Different first page (hide header on page 1)"
            checked={theme.header.skipFirstPage}
            onChange={(v) => updateTheme((t) => { t.header.skipFirstPage = v; })}
          />
        </div>
      )}

      {tab === 'footer' && (
        <div className="flex flex-col gap-3">
          <TextField
            label="Left text (e.g. College Name)"
            value={theme.footer.left?.text ?? ''}
            onChange={(e) =>
              updateTheme((t) => {
                t.footer.left = { ...(t.footer.left ?? {}), text: e.target.value };
              })
            }
          />
          <TextField
            label="Right text"
            value={theme.footer.right?.text ?? ''}
            onChange={(e) =>
              updateTheme((t) => {
                t.footer.right = { ...(t.footer.right ?? {}), text: e.target.value };
              })
            }
          />
          <Switch
            label="Show page number on right"
            checked={Boolean(theme.footer.right?.showPageNumber)}
            onChange={(v) =>
              updateTheme((t) => {
                t.footer.right = { ...(t.footer.right ?? {}), showPageNumber: v };
              })
            }
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">Page number format</span>
            <SegmentedControl
              ariaLabel="Page number format"
              value={theme.pageNumber.format}
              onChange={(v) => updateTheme((t) => { t.pageNumber.format = v; })}
              options={[
                { value: 'n', label: '1' },
                { value: 'Page n', label: 'Page 1' },
                { value: 'n / N', label: '1 / 13' },
                { value: 'roman', label: 'i, ii' },
              ]}
            />
          </div>
          <Switch
            label="Divider rule above footer"
            checked={theme.footer.rule}
            onChange={(v) => updateTheme((t) => { t.footer.rule = v; })}
          />
          <Switch
            label="Hide footer on first page"
            checked={theme.footer.skipFirstPage}
            onChange={(v) => updateTheme((t) => { t.footer.skipFirstPage = v; })}
          />
        </div>
      )}

      {tab === 'watermark' && (
        <div className="flex flex-col gap-3">
          <SegmentedControl
            ariaLabel="Watermark type"
            value={theme.watermark.kind}
            onChange={(v) => updateTheme((t) => { t.watermark.kind = v; })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'text', label: 'Text' },
              { value: 'image', label: 'Image' },
            ]}
          />

          {theme.watermark.kind === 'text' && (
            <TextField
              label="Watermark text"
              value={theme.watermark.text ?? ''}
              onChange={(e) => updateTheme((t) => { t.watermark.text = e.target.value; })}
              placeholder="e.g. CONFIDENTIAL or COLLEGE NAME"
            />
          )}

          {theme.watermark.kind !== 'none' && (
            <>
              <Slider
                label="Opacity"
                value={Math.round(theme.watermark.opacity * 100)}
                min={5}
                max={45}
                unit="%"
                onChange={(v) => updateTheme((t) => { t.watermark.opacity = v / 100; })}
              />
              <Slider
                label="Angle"
                value={theme.watermark.angle}
                min={-60}
                max={60}
                unit="°"
                onChange={(v) => updateTheme((t) => { t.watermark.angle = v; })}
              />
              <Slider
                label="Width"
                value={theme.watermark.widthPct}
                min={20}
                max={90}
                unit="%"
                onChange={(v) => updateTheme((t) => { t.watermark.widthPct = v; })}
              />
              <Switch
                label="Skip first page"
                checked={theme.watermark.skipFirstPage}
                onChange={(v) => updateTheme((t) => { t.watermark.skipFirstPage = v; })}
              />
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}
