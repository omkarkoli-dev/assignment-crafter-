import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  LevelFormat,
  NumberFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  HorizontalPositionRelativeFrom,
  VerticalPositionRelativeFrom,
  HorizontalPositionAlign,
  VerticalPositionAlign,
  TextWrappingType,
} from 'docx';
import type { AssignmentDoc, Band, Block, Run, Zone } from '../model/types';
import { hexNoHash, mmToTwips, PT_TO_HALF_PT, resolveTheme, type ResolvedTheme } from './themeResolver';
import { dataUrlToUint8Array, renderTextWatermarkPng } from './watermarkCanvas';

function buildRuns(runs: Run[], font: string, sizePt: number, colorHex: string): TextRun[] {
  return runs.map(
    (r) =>
      new TextRun({
        text: r.text,
        bold: r.bold,
        italics: r.italic,
        underline: r.underline ? {} : undefined,
        superScript: r.sup,
        subScript: r.sub,
        font,
        size: Math.round(sizePt * PT_TO_HALF_PT),
        color: hexNoHash(colorHex),
      })
  );
}

function buildZoneChildren(
  zone: Zone | undefined,
  resolved: ResolvedTheme
): TextRun[] {
  if (!zone) return [];
  const font = resolved.theme.font.family;
  const color = hexNoHash(zone.color ?? resolved.theme.colors.primary);
  const size = Math.round((resolved.theme.font.bodyPt - 1) * PT_TO_HALF_PT);
  const items: TextRun[] = [];

  if (zone.text) {
    items.push(new TextRun({ text: zone.text, bold: zone.bold, font, size, color }));
  }

  if (zone.showPageNumber) {
    if (zone.text) items.push(new TextRun({ text: '  ', font, size, color }));
    const fmt = resolved.theme.pageNumber.format;
    if (fmt === 'Page n') {
      items.push(new TextRun({ text: 'Page ', font, size, color }));
      items.push(new TextRun({ children: [PageNumber.CURRENT], font, size, color }));
    } else if (fmt === 'n / N') {
      items.push(new TextRun({ children: [PageNumber.CURRENT], font, size, color }));
      items.push(new TextRun({ text: ' / ', font, size, color }));
      items.push(new TextRun({ children: [PageNumber.TOTAL_PAGES], font, size, color }));
    } else {
      items.push(new TextRun({ children: [PageNumber.CURRENT], font, size, color }));
    }
  }

  return items;
}

function buildBandTable(
  band: Band,
  resolved: ResolvedTheme,
  position: 'header' | 'footer'
): Table {
  const colW = Math.floor(resolved.usableWidthTwips / 3);
  const remW = resolved.usableWidthTwips - colW * 2;
  const ruleColor = hexNoHash(resolved.theme.colors.primary);

  const cellBorders = {
    top:
      position === 'footer' && band.rule
        ? { style: BorderStyle.SINGLE, size: 6, color: ruleColor }
        : { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom:
      position === 'header' && band.rule
        ? { style: BorderStyle.SINGLE, size: 6, color: ruleColor }
        : { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };

  return new Table({
    width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
    columnWidths: [colW, remW, colW],
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: colW, type: WidthType.DXA },
            borders: cellBorders,
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                children: buildZoneChildren(band.left, resolved),
              }),
            ],
          }),
          new TableCell({
            width: { size: remW, type: WidthType.DXA },
            borders: cellBorders,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: buildZoneChildren(band.center, resolved),
              }),
            ],
          }),
          new TableCell({
            width: { size: colW, type: WidthType.DXA },
            borders: cellBorders,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: buildZoneChildren(band.right, resolved),
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function alternateLineHex(baseHex: string, index: number): string {
  // Spec rule: alternate two near-identical colours so Word does not merge adjacent borders
  const clean = hexNoHash(baseHex);
  if (clean === 'BFBFBF') {
    return index % 2 === 0 ? 'BFBFBF' : 'C0C0C0';
  }
  return index % 2 === 0 ? clean : 'C0C0C0';
}

function buildBlockNodes(
  block: Block,
  doc: AssignmentDoc,
  resolved: ResolvedTheme
): (Paragraph | Table)[] {
  const { font, colors } = resolved.theme;
  const lineSpacing = Math.round(font.lineSpacing * 240);

  switch (block.type) {
    case 'title':
      return [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          pageBreakBefore: block.pageBreakBefore,
          keepNext: true,
          spacing: { before: 40, after: 80, line: lineSpacing },
          children: buildRuns(block.runs, font.family, font.titlePt, colors.primary),
        }),
      ];

    case 'subtitle':
      return [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          pageBreakBefore: block.pageBreakBefore,
          keepNext: true,
          spacing: { before: 0, after: 120, line: lineSpacing },
          children: buildRuns(block.runs, font.family, font.headingPt, colors.text),
        }),
      ];

    case 'sectionBar':
      return [
        new Table({
          width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
          columnWidths: [resolved.usableWidthTwips],
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: hexNoHash(colors.primary), color: 'auto' },
                  margins: { top: 70, bottom: 70, left: 140, right: 140 },
                  borders: {
                    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  },
                  children: [
                    new Paragraph({
                      keepNext: true,
                      spacing: { before: 0, after: 0 },
                      children: buildRuns(block.runs, font.family, font.headingPt, '#FFFFFF'),
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { before: 0, after: 80 }, children: [] }),
      ];

    case 'subHeading':
      return [
        new Paragraph({
          pageBreakBefore: block.pageBreakBefore,
          keepNext: true,
          spacing: { before: 140, after: 60, line: lineSpacing },
          children: buildRuns(
            block.runs.map((r) => ({ ...r, bold: true })),
            font.family,
            font.headingPt,
            colors.primary
          ),
        }),
      ];

    case 'instruction':
      return [
        new Paragraph({
          pageBreakBefore: block.pageBreakBefore,
          spacing: { before: 60, after: 80, line: lineSpacing },
          children: buildRuns(
            block.runs.map((r) => ({ ...r, italic: true })),
            font.family,
            font.bodyPt,
            colors.text
          ),
        }),
      ];

    case 'paragraph':
      return [
        new Paragraph({
          pageBreakBefore: block.pageBreakBefore,
          spacing: { before: 40, after: 80, line: lineSpacing },
          children: buildRuns(block.runs, font.family, font.bodyPt, colors.text),
        }),
      ];

    case 'studentDetails': {
      const cols = Math.max(1, Math.min(block.fields.length, 4));
      const colW = Math.floor(resolved.usableWidthTwips / cols);
      const colWidths = Array.from({ length: cols }, (_, idx) =>
        idx === cols - 1 ? resolved.usableWidthTwips - colW * (cols - 1) : colW
      );
      const borderColor = hexNoHash(colors.border);

      const cells = block.fields.slice(0, cols).map(
        (field, idx) =>
          new TableCell({
            width: { size: colWidths[idx]!, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: hexNoHash(colors.tint), color: 'auto' },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
              left: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
              right: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
            },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${field}: `,
                    bold: true,
                    font: font.family,
                    size: Math.round(font.bodyPt * PT_TO_HALF_PT),
                    color: hexNoHash(colors.primary),
                  }),
                ],
              }),
            ],
          })
      );

      return [
        new Table({
          width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
          columnWidths: colWidths,
          rows: [new TableRow({ cantSplit: true, children: cells })],
        }),
        new Paragraph({ spacing: { before: 0, after: 100 }, children: [] }),
      ];
    }

    case 'question': {
      const qRuns: TextRun[] = [
        new TextRun({
          text: `${block.label}  `,
          bold: true,
          font: font.family,
          size: Math.round(resolved.questionPt * PT_TO_HALF_PT),
          color: hexNoHash(colors.primary),
        }),
        ...buildRuns(block.runs, font.family, resolved.questionPt, colors.text),
      ];
      if (typeof block.marks === 'number') {
        qRuns.push(
          new TextRun({
            text: `  [${block.marks} ${block.marks === 1 ? 'mark' : 'marks'}]`,
            bold: true,
            font: font.family,
            size: Math.round((resolved.questionPt - 0.5) * PT_TO_HALF_PT),
            color: hexNoHash(colors.primary),
          })
        );
      }
      const nodes: (Paragraph | Table)[] = [
        new Paragraph({
          pageBreakBefore: block.pageBreakBefore,
          keepNext: true,
          spacing: { before: 140, after: 60, line: lineSpacing },
          children: qRuns,
        }),
      ];
      for (const child of block.children) {
        if (doc.mode === 'guideline' && child.type === 'answer') continue;
        nodes.push(...buildBlockNodes(child, doc, resolved));
      }
      return nodes;
    }

    case 'list':
      return block.items.map(
        (item) =>
          new Paragraph({
            numbering: {
              reference: block.ordered ? 'assigncraft-ordered' : 'assigncraft-bullets',
              level: item.level,
            },
            spacing: { before: 20, after: 40, line: lineSpacing },
            children: buildRuns(item.runs, font.family, font.bodyPt, colors.text),
          })
      );

    case 'table': {
      const colCount = Math.max(block.header.length, 1);
      const totalWeight = block.widths.reduce((a, b) => a + b, 0) || colCount;
      const colWidths = Array.from({ length: colCount }, (_, idx) =>
        Math.floor(((block.widths[idx] ?? 100 / colCount) / totalWeight) * resolved.usableWidthTwips)
      );
      const widthSum = colWidths.reduce((a, b) => a + b, 0);
      colWidths[colCount - 1] = (colWidths[colCount - 1] ?? 0) + (resolved.usableWidthTwips - widthSum);

      const borderColor = hexNoHash(colors.border);
      const cellBorders = {
        top: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
        left: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
        right: { style: BorderStyle.SINGLE, size: 4, color: borderColor },
      };

      const headerRow = new TableRow({
        tableHeader: block.repeatHeader,
        cantSplit: true,
        children: block.header.map(
          (h, idx) =>
            new TableCell({
              width: { size: colWidths[idx]!, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: hexNoHash(colors.tint), color: 'auto' },
              margins: { top: 70, bottom: 70, left: 100, right: 100 },
              borders: cellBorders,
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: h,
                      bold: true,
                      font: font.family,
                      size: Math.round(font.bodyPt * PT_TO_HALF_PT),
                      color: hexNoHash(colors.primary),
                    }),
                  ],
                }),
              ],
            })
        ),
      });

      const bodyRows = block.rows.map(
        (row) =>
          new TableRow({
            cantSplit: true,
            children: row.map(
              (cell, idx) =>
                new TableCell({
                  width: { size: colWidths[idx] ?? colWidths[0]!, type: WidthType.DXA },
                  columnSpan: cell.colSpan,
                  shading: cell.shaded
                    ? { type: ShadingType.CLEAR, fill: hexNoHash(colors.tint), color: 'auto' }
                    : undefined,
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  borders: cellBorders,
                  children: cell.paragraphs.map(
                    (pRuns) =>
                      new Paragraph({
                        spacing: { before: 0, after: 40 },
                        children: buildRuns(pRuns, font.family, font.bodyPt, colors.text),
                      })
                  ),
                })
            ),
          })
      );

      return [
        new Table({
          width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
          columnWidths: colWidths,
          rows: [headerRow, ...bodyRows],
        }),
        new Paragraph({ spacing: { before: 0, after: 100 }, children: [] }),
      ];
    }

    case 'box': {
      const accentHex =
        block.variant === 'warning'
          ? 'B42318'
          : block.variant === 'caution'
          ? '92580A'
          : hexNoHash(colors.primary);
      const fillHex =
        block.variant === 'letter' ? 'FFFFFF' : hexNoHash(colors.tint);

      return [
        new Table({
          width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
          columnWidths: [resolved.usableWidthTwips],
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: fillHex, color: 'auto' },
                  margins: { top: 100, bottom: 100, left: 160, right: 140 },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                    right: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                    left: { style: BorderStyle.SINGLE, size: 18, color: accentHex },
                  },
                  children: block.paragraphs.map(
                    (pRuns) =>
                      new Paragraph({
                        spacing: { before: 20, after: 40, line: lineSpacing },
                        children: buildRuns(pRuns, font.family, font.bodyPt, colors.text),
                      })
                  ),
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { before: 0, after: 100 }, children: [] }),
      ];
    }

    case 'answer': {
      if (doc.mode === 'guideline') return [];

      if (block.kind === 'blankBox' || block.kind === 'drawing') {
        const heightTwips = mmToTwips(block.heightMm ?? 35);
        return [
          new Table({
            width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
            columnWidths: [resolved.usableWidthTwips],
            rows: [
              new TableRow({
                cantSplit: true,
                height: { value: heightTwips, rule: 'atLeast' },
                children: [
                  new TableCell({
                    width: { size: resolved.usableWidthTwips, type: WidthType.DXA },
                    margins: { top: 80, bottom: 80, left: 120, right: 120 },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                      left: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                      right: { style: BorderStyle.SINGLE, size: 4, color: hexNoHash(colors.border) },
                    },
                    children: [
                      new Paragraph({
                        children: block.prefix
                          ? [
                              new TextRun({
                                text: block.prefix,
                                italics: true,
                                font: font.family,
                                size: Math.round((font.bodyPt - 1) * PT_TO_HALF_PT),
                                color: hexNoHash(colors.border),
                              }),
                            ]
                          : [],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 0, after: 80 }, children: [] }),
        ];
      }

      if (block.kind === 'mcq' && block.options && block.options.length > 0) {
        return block.options.map(
          (opt, idx) =>
            new Paragraph({
              spacing: { before: 20, after: 40 },
              children: [
                new TextRun({
                  text: `☐  (${String.fromCharCode(97 + idx)}) ${opt}`,
                  font: font.family,
                  size: Math.round(font.bodyPt * PT_TO_HALF_PT),
                  color: hexNoHash(colors.text),
                }),
              ],
            })
        );
      }

      // Default: ruled answer lines with alternating border hex so Word never merges them
      const count = block.lines ?? 3;
      const lines: Paragraph[] = [];
      for (let idx = 0; idx < count; idx += 1) {
        lines.push(
          new Paragraph({
            keepNext: idx === 0 && count > 1, // spec: keepNext only on first line of answer
            spacing: {
              before: 0,
              after: 0,
              line: resolved.answerPitchTwips,
              lineRule: 'exact',
            },
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: alternateLineHex(colors.answerLine, idx),
              },
            },
            children:
              idx === 0 && block.prefix
                ? [
                    new TextRun({
                      text: block.prefix,
                      italics: true,
                      font: font.family,
                      size: Math.round((font.bodyPt - 1) * PT_TO_HALF_PT),
                      color: hexNoHash(colors.border),
                    }),
                  ]
                : [new TextRun({ text: ' ' })],
          })
        );
      }
      lines.push(new Paragraph({ spacing: { before: 0, after: 80 }, children: [] }));
      return lines;
    }

    case 'image':
    case 'diagram': {
      const asset = doc.assets[block.assetId];
      const nodes: (Paragraph | Table)[] = [];
      if (asset && asset.dataUrl.startsWith('data:image/')) {
        const bytes = dataUrlToUint8Array(asset.dataUrl);
        const widthPx = Math.round((block.widthMm / 25.4) * 96);
        const aspect = asset.width > 0 ? asset.height / asset.width : 0.6;
        const heightPx = Math.max(40, Math.round(widthPx * aspect));
        const imgType = asset.mimeType.includes('jpeg') || asset.mimeType.includes('jpg') ? 'jpg' : 'png';

        nodes.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 40 },
            children: [
              new ImageRun({
                data: bytes,
                type: imgType,
                transformation: { width: widthPx, height: heightPx },
              }),
            ],
          })
        );
      }
      if (block.caption) {
        nodes.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 20, after: 100 },
            children: [
              new TextRun({
                text: block.caption,
                italics: true,
                font: font.family,
                size: Math.round((font.bodyPt - 1) * PT_TO_HALF_PT),
                color: hexNoHash(colors.border),
              }),
            ],
          })
        );
      }
      return nodes;
    }

    case 'pageBreak':
      return [new Paragraph({ children: [new PageBreak()] })];
  }
}

/**
 * Builds a standards-compliant A4/Letter DOCX Blob directly in the browser (or Node tests).
 */
export async function buildDocxBlob(doc: AssignmentDoc): Promise<Blob> {
  const resolved = resolveTheme(doc.theme);
  const bodyChildren: (Paragraph | Table)[] = [];

  for (const block of doc.blocks) {
    bodyChildren.push(...buildBlockNodes(block, doc, resolved));
  }

  // Optional watermark image in header (floating behind text)
  let watermarkPara: Paragraph | null = null;
  const wm = doc.theme.watermark;
  if (wm.kind === 'text' && wm.text) {
    const rendered = await renderTextWatermarkPng({
      text: wm.text,
      angle: wm.angle,
      opacity: wm.opacity,
      color: doc.theme.colors.primary,
      fontFamily: doc.theme.font.family,
    });
    if (rendered) {
      const targetWidthPx = Math.round(((resolved.pageWidthMm * wm.widthPct) / 100 / 25.4) * 96);
      watermarkPara = new Paragraph({
        children: [
          new ImageRun({
            data: rendered.bytes,
            type: 'png',
            transformation: { width: targetWidthPx, height: targetWidthPx },
            floating: {
              behindDocument: true,
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                align: HorizontalPositionAlign.CENTER,
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                align: VerticalPositionAlign.CENTER,
              },
              wrap: { type: TextWrappingType.NONE },
            },
          }),
        ],
      });
    }
  } else if (wm.kind === 'image' && wm.assetId && doc.assets[wm.assetId]) {
    const asset = doc.assets[wm.assetId]!;
    const bytes = dataUrlToUint8Array(asset.dataUrl);
    const targetWidthPx = Math.round(((resolved.pageWidthMm * wm.widthPct) / 100 / 25.4) * 96);
    const aspect = asset.width > 0 ? asset.height / asset.width : 1;
    watermarkPara = new Paragraph({
      children: [
        new ImageRun({
          data: bytes,
          type: asset.mimeType.includes('jpeg') ? 'jpg' : 'png',
          transformation: { width: targetWidthPx, height: Math.round(targetWidthPx * aspect) },
          floating: {
            behindDocument: true,
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.PAGE,
              align: HorizontalPositionAlign.CENTER,
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PAGE,
              align: VerticalPositionAlign.CENTER,
            },
            wrap: { type: TextWrappingType.NONE },
          },
        }),
      ],
    });
  }

  const defaultHeaderChildren: (Paragraph | Table)[] = [
    buildBandTable(doc.theme.header, resolved, 'header'),
  ];
  if (watermarkPara) defaultHeaderChildren.push(watermarkPara);

  const differentFirstPage =
    doc.theme.header.skipFirstPage ||
    doc.theme.footer.skipFirstPage ||
    doc.theme.watermark.skipFirstPage;

  const firstHeaderChildren: (Paragraph | Table)[] = [];
  if (!doc.theme.header.skipFirstPage) {
    firstHeaderChildren.push(buildBandTable(doc.theme.header, resolved, 'header'));
  }
  if (watermarkPara && !doc.theme.watermark.skipFirstPage) {
    firstHeaderChildren.push(watermarkPara);
  }

  const docxDocument = new Document({
    title: doc.meta.title,
    creator: 'AssignCraft',
    numbering: {
      config: [
        {
          reference: 'assigncraft-bullets',
          levels: [
            { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 420, hanging: 220 } } } },
            { level: 1, format: LevelFormat.BULLET, text: '◦', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 840, hanging: 220 } } } },
            { level: 2, format: LevelFormat.BULLET, text: '▪', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1260, hanging: 220 } } } },
          ],
        },
        {
          reference: 'assigncraft-ordered',
          levels: [
            { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 420, hanging: 220 } } } },
            { level: 1, format: LevelFormat.LOWER_LETTER, text: '%2)', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 840, hanging: 220 } } } },
            { level: 2, format: LevelFormat.LOWER_ROMAN, text: '(%3)', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1260, hanging: 220 } } } },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: differentFirstPage,
          page: {
            size: {
              width: resolved.pageWidthTwips,
              height: resolved.pageHeightTwips,
            },
            margin: resolved.marginsTwips,
            pageNumbers: {
              start: doc.theme.pageNumber.startAt,
              formatType:
                doc.theme.pageNumber.format === 'roman'
                  ? NumberFormat.LOWER_ROMAN
                  : NumberFormat.DECIMAL,
            },
          },
        },
        headers: {
          default: new Header({ children: defaultHeaderChildren }),
          first: differentFirstPage ? new Header({ children: firstHeaderChildren }) : undefined,
        },
        footers: {
          default: new Footer({ children: [buildBandTable(doc.theme.footer, resolved, 'footer')] }),
          first: differentFirstPage
            ? new Footer({
                children: doc.theme.footer.skipFirstPage
                  ? []
                  : [buildBandTable(doc.theme.footer, resolved, 'footer')],
              })
            : undefined,
        },
        children: bodyChildren,
      },
    ],
  });

  return Packer.toBlob(docxDocument);
}
