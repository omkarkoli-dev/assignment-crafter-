/**
 * Renders a rotated, semi-transparent text watermark to a PNG Uint8Array using
 * an offscreen HTML5 Canvas so Word, LibreOffice, and PDF match identically.
 */
export async function renderTextWatermarkPng(options: {
  text: string;
  angle: number;
  opacity: number;
  color: string;
  fontFamily: string;
}): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined') {
    return null;
  }

  const width = 900;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((options.angle * Math.PI) / 180);
  ctx.globalAlpha = Math.max(0.02, Math.min(0.6, options.opacity));
  ctx.fillStyle = options.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Fit font size dynamically to canvas width
  let fontSize = 110;
  ctx.font = `bold ${fontSize}px ${options.fontFamily}, serif`;
  while (ctx.measureText(options.text).width > width * 0.85 && fontSize > 28) {
    fontSize -= 6;
    ctx.font = `bold ${fontSize}px ${options.fontFamily}, serif`;
  }

  ctx.fillText(options.text, 0, 0);
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  const bytes = dataUrlToUint8Array(dataUrl);
  return { bytes, width, height };
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(',');
  const base64 = parts[1] ?? '';
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(base64, 'base64'));
}
