import type { Content, TDocumentDefinitions, ContentText } from 'pdfmake/interfaces';
import type { AssignmentDoc, Band, Block, Run, Zone } from '../model/types';
import { formatPageNumber, mmToPt, resolveTheme, type ResolvedTheme } from './themeResolver';

function runsToPdfText(runs: Run[], color: string, fontSize: number): ContentText {
  return {
    text: runs.map((r) => ({
      text: r.text,
      bold: r.bold,
      italics: r.italic,
      decoration: r.underline ? ('underline' as const) : undefined,
      sup: r.sup,
      sub: r.sub,
    })),
    fontSize,
    color,
  };
}

function zoneText(
  zone: Zone | undefined,
  currentPage: number,
  pageCount: number,
  resolved: ResolvedTheme
): string {
  if (!zone) return '';
  const parts: string[] = [];
  if (zone.text) parts.push(zone.text);
  if (zone.showPageNumber) {
    parts.push(
      formatPageNumber(
        currentPage,
        pageCount,
        resolved.theme.pageNumber.format,
        resolved.theme.pageNumber.startAt
      )
    );
  }
  return parts.join('  ');
}

function buildBandPdf(
  band: Band,
  currentPage: number,
  pageCount: number,
  resolved: ResolvedTheme,
  position: 'header' | 'footer'
): Content {
  if (band.skipFirstPage && currentPage === 1) {
    return { text: '' };
  }
  const [mLeft, , mRight] = resolved.marginsPt;
  const primary = resolved.theme.colors.primary;
  const fontSize = Math.max(8, resolved.theme.font.bodyPt - 1);

  const row = [
    {
      text: zoneText(band.left, currentPage, pageCount, resolved),
      alignment: 'left' as const,
      bold: band.left?.bold,
      color: band.left?.color ?? primary,
      fontSize,
    },
    {
      text: zoneText(band.center, currentPage, pageCount, resolved),
      alignment: 'center' as const,
      bold: band.center?.bold,
      color: band.center?.color ?? primary,
      fontSize,
    },
    {
      text: zoneText(band.right, currentPage, pageCount, resolved),
      alignment: 'right' as const,
      bold: band.right?.bold,
      color: band.right?.color ?? primary,
      fontSize,
    },
  ];

  return {
    margin: position === 'header' ? [mLeft, 18, mRight, 0] : [mLeft, 6, mRight, 0],
    table: {
      widths: ['*', '*', '*'],
      body: [row],
    },
    layout: {
      hLineWidth: (i: number) => {
        if (!band.rule) return 0;
        if (position === 'header' && i === 1) return 0.8;
        if (position === 'footer' && i === 0) return 0.8;
        return 0;
      },
      vLineWidth: () => 0,
      hLineColor: () => primary,
      paddingTop: () => (position === 'footer' ? 4 : 0),
      paddingBottom: () => (position === 'header' ? 4 : 0),
      paddingLeft: () => 0,
      paddingRight: () => 0,
    },
  };
}

function buildBlockPdf(block: Block, doc: AssignmentDoc, resolved: ResolvedTheme): Content[] {
  const { font, colors } = resolved.theme;

  switch (block.type) {
    case 'title':
      return [
        {
          ...runsToPdfText(block.runs, colors.primary, font.titlePt),
          alignment: 'center',
          bold: true,
          margin: [0, 0, 0, 4],
          pageBreak: block.pageBreakBefore ? 'before' : undefined,
        },
      ];

    case 'subtitle':
      return [
        {
          ...runsToPdfText(block.runs, colors.text, font.headingPt),
          alignment: 'center',
          margin: [0, 0, 0, 8],
          pageBreak: block.pageBreakBefore ? 'before' : undefined,
        },
      ];

    case 'sectionBar':
      return [
        {
          margin: [0, 8, 0, 6],
          pageBreak: block.pageBreakBefore ? 'before' : undefined,
          table: {
            widths: ['*'],
            body: [
              [
                {
                  ...runsToPdfText(block.runs, '#FFFFFF', font.headingPt),
                  bold: true,
                  fillColor: colors.primary,
                  margin: [6, 4, 6, 4],
                },
              ],
            ],
          },
          layout: 'noBorders',
        },
      ];

    case 'subHeading':
      return [
        {
          ...runsToPdfText(block.runs, colors.primary, font.headingPt),
          bold: true,
          margin: [0, 8, 0, 3],
          pageBreak: block.pageBreakBefore ? 'before' : undefined,
        },
      ];

    case 'instruction':
      return [
        {
          ...runsToPdfText(block.runs, colors.text, font.bodyPt),
          italics: true,
          margin: [0, 3, 0, 5],
        },
      ];

    case 'paragraph':
      return [
        {
          ...runsToPdfText(block.runs, colors.text, font.bodyPt),
          margin: [0, 2, 0, 5],
          pageBreak: block.pageBreakBefore ? 'before' : undefined,
        },
      ];

    case 'studentDetails': {
      const fields = block.fields.slice(0, 4);
      const widths = fields.map(() => '*');
      return [
        {
          margin: [0, 4, 0, 8],
          table: {
            widths,
            body: [
              fields.map((f) => ({
                text: `${f}: `,
                bold: true,
                fontSize: font.bodyPt,
                color: colors.primary,
                fillColor: colors.tint,
                margin: [4, 4, 4, 4],
              })),
            ],
          },
          layout: {
            hLineColor: () => colors.border,
            vLineColor: () => colors.border,
            hLineWidth: () => 0.5,
            vLineWidth: () => 0.5,
          },
        },
      ];
    }

    case 'question': {
      const qHeader: Content = {
        margin: [0, 8, 0, 4],
        pageBreak: block.pageBreakBefore ? 'before' : undefined,
        text: [
          { text: `${block.label}  `, bold: true, color: colors.primary, fontSize: resolved.questionPt },
          ...block.runs.map((r) => ({
            text: r.text,
            bold: r.bold,
            italics: r.italic,
            color: colors.text,
            fontSize: resolved.questionPt,
          })),
          ...(typeof block.marks === 'number'
            ? [
                {
                  text: `  [${block.marks} ${block.marks === 1 ? 'mark' : 'marks'}]`,
                  bold: true,
                  color: colors.primary,
                  fontSize: resolved.questionPt - 0.5,
                },
              ]
            : []),
        ],
      };

      const childNodes: Content[] = [];
      for (const child of block.children) {
        if (doc.mode === 'guideline' && child.type === 'answer') continue;
        childNodes.push(...buildBlockPdf(child, doc, resolved));
      }
      return [qHeader, ...childNodes];
    }

    case 'list': {
      const listItems = block.items.map((item) => ({
        ...runsToPdfText(item.runs, colors.text, font.bodyPt),
        margin: [item.level * 14, 1, 0, 2] as [number, number, number, number],
      }));
      return [block.ordered ? { ol: listItems, margin: [0, 2, 0, 6] } : { ul: listItems, margin: [0, 2, 0, 6] }];
    }

    case 'table': {
      const widths = block.widths.map((w) => `${w}%`);
      const headerRow = block.header.map((h) => ({
        text: h,
        bold: true,
        color: colors.primary,
        fillColor: colors.tint,
        fontSize: font.bodyPt,
        margin: [4, 4, 4, 4],
      }));
      const bodyRows = block.rows.map((row) =>
        row.map((cell) => ({
          stack: cell.paragraphs.map((p) => runsToPdfText(p, colors.text, font.bodyPt)),
          fillColor: cell.shaded ? colors.tint : undefined,
          colSpan: cell.colSpan,
          margin: [4, 3, 4, 3],
        }))
      );

      return [
        {
          margin: [0, 4, 0, 8],
          table: {
            headerRows: block.repeatHeader ? 1 : 0,
            dontBreakRows: true,
            widths: widths.length === block.header.length ? widths : block.header.map(() => '*'),
            body: [headerRow, ...bodyRows],
          },
          layout: {
            hLineColor: () => colors.border,
            vLineColor: () => colors.border,
            hLineWidth: () => 0.5,
            vLineWidth: () => 0.5,
          },
        },
      ];
    }

    case 'box': {
      const accent =
        block.variant === 'warning'
          ? '#B42318'
          : block.variant === 'caution'
          ? '#92580A'
          : colors.primary;
      const fill = block.variant === 'letter' ? '#FFFFFF' : colors.tint;
      return [
        {
          margin: [0, 4, 0, 8],
          table: {
            widths: ['*'],
            body: [
              [
                {
                  stack: block.paragraphs.map((p) => ({
                    ...runsToPdfText(p, colors.text, font.bodyPt),
                    margin: [0, 1, 0, 2],
                  })),
                  fillColor: fill,
                  margin: [8, 6, 8, 6],
                },
              ],
            ],
          },
          layout: {
            hLineColor: () => colors.border,
            vLineColor: (i: number) => (i === 0 ? accent : colors.border),
            hLineWidth: () => 0.5,
            vLineWidth: (i: number) => (i === 0 ? 3 : 0.5),
          },
        },
      ];
    }

    case 'answer': {
      if (doc.mode === 'guideline') return [];

      if (block.kind === 'blankBox' || block.kind === 'drawing') {
        const h = mmToPt(block.heightMm ?? 35);
        return [
          {
            margin: [0, 4, 0, 8],
            table: {
              widths: ['*'],
              heights: [h],
              body: [
                [
                  {
                    text: block.prefix ?? '',
                    italics: true,
                    fontSize: font.bodyPt - 1,
                    color: colors.border,
                    margin: [6, 4, 6, 4],
                  },
                ],
              ],
            },
            layout: {
              hLineColor: () => colors.border,
              vLineColor: () => colors.border,
              hLineWidth: () => 0.6,
              vLineWidth: () => 0.6,
            },
          },
        ];
      }

      if (block.kind === 'mcq' && block.options && block.options.length > 0) {
        return [
          {
            margin: [8, 2, 0, 6],
            stack: block.options.map((opt, idx) => ({
              text: `[  ]  (${String.fromCharCode(97 + idx)}) ${opt}`,
              fontSize: font.bodyPt,
              color: colors.text,
              margin: [0, 2, 0, 2],
            })),
          },
        ];
      }

      const lineCount = block.lines ?? 3;
      const body = Array.from({ length: lineCount }, (_, idx) => [
        {
          text: idx === 0 && block.prefix ? block.prefix : ' ',
          italics: true,
          fontSize: font.bodyPt - 1,
          color: colors.border,
        },
      ]);

      return [
        {
          margin: [0, 2, 0, 8],
          table: {
            widths: ['*'],
            heights: resolved.answerPitchPt,
            body,
          },
          layout: {
            hLineWidth: (i: number) => (i === 0 ? 0 : 0.6),
            vLineWidth: () => 0,
            hLineColor: () => colors.answerLine,
            paddingTop: () => 0,
            paddingBottom: () => 0,
            paddingLeft: () => 0,
            paddingRight: () => 0,
          },
        },
      ];
    }

    case 'image':
    case 'diagram': {
      const asset = doc.assets[block.assetId];
      const out: Content[] = [];
      if (asset && asset.dataUrl.startsWith('data:image/')) {
        out.push({
          image: asset.dataUrl,
          width: Math.min(resolved.usableWidthPt, mmToPt(block.widthMm)),
          alignment: 'center',
          margin: [0, 6, 0, 2],
        });
      }
      if (block.caption) {
        out.push({
          text: block.caption,
          italics: true,
          fontSize: font.bodyPt - 1,
          color: colors.border,
          alignment: 'center',
          margin: [0, 0, 0, 6],
        });
      }
      return out;
    }

    case 'pageBreak':
      return [{ text: '', pageBreak: 'after' }];
  }
}

/**
 * Generates the pdfmake TDocumentDefinitions directly from AssignmentDoc + resolveTheme.
 */
export function buildPdfDefinition(doc: AssignmentDoc): TDocumentDefinitions {
  const resolved = resolveTheme(doc.theme);
  const content: Content[] = [];

  for (const block of doc.blocks) {
    content.push(...buildBlockPdf(block, doc, resolved));
  }

  return {
    info: {
      title: doc.meta.title,
      author: 'AssignCraft',
    },
    pageSize: doc.theme.page.size === 'Letter' ? 'LETTER' : 'A4',
    pageOrientation: doc.theme.page.orientation,
    pageMargins: resolved.marginsPt,
    defaultStyle: {
      fontSize: doc.theme.font.bodyPt,
      lineHeight: doc.theme.font.lineSpacing,
      color: doc.theme.colors.text,
    },
    header: (currentPage, pageCount) =>
      buildBandPdf(doc.theme.header, currentPage, pageCount, resolved, 'header'),
    footer: (currentPage, pageCount) =>
      buildBandPdf(doc.theme.footer, currentPage, pageCount, resolved, 'footer'),
    background: (currentPage) => {
      const wm = doc.theme.watermark;
      if (wm.kind === 'none') return '';
      if (wm.skipFirstPage && currentPage === 1) return '';
      if (wm.kind === 'text' && wm.text) {
        return {
          text: wm.text,
          color: doc.theme.colors.primary,
          opacity: wm.opacity,
          bold: true,
          fontSize: 54,
          alignment: 'center',
          margin: [0, Math.round(resolved.pageHeightPt * 0.42), 0, 0],
        };
      }
      if (wm.kind === 'image' && wm.assetId && doc.assets[wm.assetId]) {
        return {
          image: doc.assets[wm.assetId]!.dataUrl,
          width: Math.round((resolved.pageWidthPt * wm.widthPct) / 100),
          opacity: wm.opacity,
          alignment: 'center',
          margin: [0, Math.round(resolved.pageHeightPt * 0.25), 0, 0],
        };
      }
      return '';
    },
    content,
  };
}

/**
 * Compiles the AssignmentDoc into a PDF Uint8Array entirely in the browser.
 */
export async function buildPdfBytes(doc: AssignmentDoc): Promise<Uint8Array> {
  const pdfMakeModule = await import('pdfmake/build/pdfmake');
  const pdfFontsModule = await import('pdfmake/build/vfs_fonts');

  const pdfMake = pdfMakeModule.default ?? pdfMakeModule;
  const vfs =
    (pdfFontsModule as unknown as { pdfMake?: { vfs?: Record<string, string> }; vfs?: Record<string, string> })
      .pdfMake?.vfs ??
    (pdfFontsModule as unknown as { vfs?: Record<string, string> }).vfs;

  if (vfs && 'vfs' in pdfMake) {
    (pdfMake as unknown as { vfs: Record<string, string> }).vfs = vfs;
  }

  const definition = buildPdfDefinition(doc);

  return new Promise<Uint8Array>((resolve, reject) => {
    try {
      const pdfDoc = pdfMake.createPdf(definition);
      pdfDoc.getBuffer((buffer: Uint8Array) => {
        resolve(new Uint8Array(buffer));
      });
    } catch (err) {
      reject(err);
    }
  });
}

export async function buildPdfBlob(doc: AssignmentDoc): Promise<Blob> {
  const bytes = await buildPdfBytes(doc);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

/**
 * Checks whether the document contains Devanagari (Marathi / Hindi) characters
 * so the UI can also offer the browser Print / Save-as-PDF view for flawless complex-script shaping.
 */
export function containsDevanagari(doc: AssignmentDoc): boolean {
  return /[\u0900-\u097F]/.test(JSON.stringify(doc.blocks));
}
