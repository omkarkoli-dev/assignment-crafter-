import { sanitiseSvg } from '../parse/normalise';

export type DiagramTemplateId = 'flowchart' | 'block' | 'cycle' | 'tree';

export interface DiagramTemplate {
  id: DiagramTemplateId;
  label: string;
  defaultNodes: string[];
  toMermaid: (nodes: string[]) => string;
}

function cleanLabel(s: string): string {
  return s.replace(/["[\]()]/g, '').trim() || 'Step';
}

export const DIAGRAM_TEMPLATES: DiagramTemplate[] = [
  {
    id: 'flowchart',
    label: 'Flowchart',
    defaultNodes: ['Start', 'Input Data', 'Process', 'Output Result'],
    toMermaid: (nodes) => {
      const safe = nodes.filter((n) => n.trim().length > 0);
      if (safe.length === 0) return 'flowchart TD\n  A["Start"]';
      const lines = ['flowchart TD'];
      safe.forEach((n, idx) => {
        lines.push(`  N${idx}["${cleanLabel(n)}"]`);
        if (idx > 0) lines.push(`  N${idx - 1} --> N${idx}`);
      });
      return lines.join('\n');
    },
  },
  {
    id: 'block',
    label: 'Block Diagram',
    defaultNodes: ['Input', 'Controller', 'Processor', 'Output'],
    toMermaid: (nodes) => {
      const safe = nodes.filter((n) => n.trim().length > 0);
      const lines = ['flowchart LR'];
      safe.forEach((n, idx) => {
        lines.push(`  B${idx}["${cleanLabel(n)}"]`);
        if (idx > 0) lines.push(`  B${idx - 1} --> B${idx}`);
      });
      return lines.join('\n');
    },
  },
  {
    id: 'cycle',
    label: 'Cycle',
    defaultNodes: ['Plan', 'Build', 'Test', 'Review'],
    toMermaid: (nodes) => {
      const safe = nodes.filter((n) => n.trim().length > 0);
      const lines = ['flowchart LR'];
      safe.forEach((n, idx) => {
        lines.push(`  C${idx}["${cleanLabel(n)}"]`);
      });
      safe.forEach((_, idx) => {
        const next = (idx + 1) % safe.length;
        lines.push(`  C${idx} --> C${next}`);
      });
      return lines.join('\n');
    },
  },
  {
    id: 'tree',
    label: 'Tree',
    defaultNodes: ['Root Topic', 'Branch A', 'Branch B', 'Branch C'],
    toMermaid: (nodes) => {
      const safe = nodes.filter((n) => n.trim().length > 0);
      if (safe.length === 0) return 'flowchart TD\n  R["Root"]';
      const lines = ['flowchart TD', `  T0["${cleanLabel(safe[0]!)}"]`];
      safe.slice(1).forEach((n, idx) => {
        lines.push(`  T${idx + 1}["${cleanLabel(n)}"]`);
        lines.push(`  T0 --> T${idx + 1}`);
      });
      return lines.join('\n');
    },
  },
];

let mermaidInitialised = false;

/**
 * Renders Mermaid source strictly (htmlLabels: false, securityLevel: 'strict')
 * so PNG conversion is reliable and XSS-safe.
 */
export async function renderMermaidSvg(source: string): Promise<string> {
  const mermaid = (await import('mermaid')).default;
  if (!mermaidInitialised) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      flowchart: { htmlLabels: false },
      theme: 'neutral',
    });
    mermaidInitialised = true;
  }

  const renderId = `ac-mmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { svg } = await mermaid.render(renderId, source);
  return sanitiseSvg(svg);
}

/**
 * Rasterises a sanitised SVG into a 300-dpi PNG data URL sized for the print width in mm.
 */
export async function svgToPngDataUrl(
  svgString: string,
  targetWidthMm = 140
): Promise<{ dataUrl: string; width: number; height: number }> {
  const dpi = 300;
  const targetPxWidth = Math.max(600, Math.round((targetWidthMm / 25.4) * dpi));

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load SVG for PNG rasterisation.'));
      el.src = url;
    });

    const ratio = img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 0.6;
    const width = targetPxWidth;
    const height = Math.max(240, Math.round(width * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return { dataUrl: canvas.toDataURL('image/png'), width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
