import type { Block, Label } from '../model/types';

/**
 * Composites numbered callout pins onto a base image at 300 dpi.
 * In Practice Mode, pin names are hidden so students fill in the blank component table.
 */
export async function renderLabelledFigurePng(
  baseImageDataUrl: string,
  labels: Label[],
  practiceMode: boolean
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load figure image.'));
    el.src = baseImageDataUrl;
  });

  const width = Math.max(img.naturalWidth, 1200);
  const scale = width / Math.max(img.naturalWidth, 1);
  const height = Math.round(img.naturalHeight * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.drawImage(img, 0, 0, width, height);

  const pinRadius = Math.max(18, Math.round(width * 0.018));

  for (const pin of labels) {
    const px = pin.x * width;
    const py = pin.y * height;

    // Pin circle
    ctx.beginPath();
    ctx.arc(px, py, pinRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#1F3864';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Pin number
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.round(pinRadius * 1.1)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(pin.n), px, py);

    // Optional text callout pill (hidden in Practice Mode)
    if (!practiceMode && pin.name.trim().length > 0) {
      ctx.font = `600 ${Math.round(pinRadius * 0.9)}px sans-serif`;
      const textW = ctx.measureText(pin.name).width;
      const boxW = textW + 20;
      const boxH = pinRadius * 1.6;
      const bx = px + pinRadius + 8 + boxW > width ? px - pinRadius - 8 - boxW : px + pinRadius + 8;
      const by = py - boxH / 2;

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = '#1F3864';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = '#1E293B';
      ctx.textAlign = 'left';
      ctx.fillText(pin.name, bx + 10, py);
    }
  }

  return { dataUrl: canvas.toDataURL('image/png'), width, height };
}

/**
 * Generates an optional Component-Function table paired with a labelled figure.
 * In Practice Mode, Component & Function columns stay blank for students to complete.
 */
export function buildLabelTableBlock(labels: Label[], practiceMode: boolean): Block {
  return {
    id: `tbl-lbl-${Date.now()}`,
    type: 'table',
    widths: [12, 33, 55],
    header: ['Pin', 'Component / Part', 'Function / Description'],
    repeatHeader: true,
    rows: labels.map((l) => [
      { paragraphs: [[{ text: String(l.n), bold: true }]] },
      { paragraphs: [[{ text: practiceMode ? '' : l.name }]] },
      { paragraphs: [[{ text: practiceMode ? '' : l.description ?? '' }]] },
    ]),
  };
}
