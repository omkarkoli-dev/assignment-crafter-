'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Sparkles, XCircle } from 'lucide-react';
import {
  aiAddQuestions,
  aiDiagramFromText,
  aiGenerateAssignment,
  aiImproveStructure,
  aiRewriteSelection,
} from '@/lib/ai/client';
import { renderMermaidSvg, svgToPngDataUrl } from '@/lib/diagrams/mermaidHelper';
import type { Block } from '@/lib/model/types';
import { blockToPlainText } from '@/lib/parse/warnings';
import { useEditorStore } from '@/lib/storage/store';
import { usePwa } from '@/components/pwa/PwaProvider';
import { Button, Drawer, TextField, useToast } from '@/components/ui';

type AiAction = 'structure' | 'generate' | 'addQuestions' | 'rewrite' | 'diagram';

export interface AiPanelProps {
  open: boolean;
  onClose: () => void;
}

export function AiPanel({ open, onClose }: AiPanelProps) {
  const doc = useEditorStore((s) => s.doc);
  const apiKey = useEditorStore((s) => s.sessionApiKey);
  const model = useEditorStore((s) => s.selectedModel);
  const addBlock = useEditorStore((s) => s.addBlock);
  const addAsset = useEditorStore((s) => s.addAsset);
  const changeBlockType = useEditorStore((s) => s.changeBlockType);
  const { isOffline } = usePwa();
  const { showToast } = useToast();

  const [action, setAction] = useState<AiAction>('generate');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewSummary, setPreviewSummary] = useState('');
  const [pendingBlocks, setPendingBlocks] = useState<Block[] | null>(null);
  const [pendingLabels, setPendingLabels] = useState<{ blockId: string; type: Block['type'] }[] | null>(null);
  const [privacyAck, setPrivacyAck] = useState(false);

  // Action-specific inputs
  const [topic, setTopic] = useState('Software Engineering SDLC');
  const [subject, setSubject] = useState('Computer Engineering');
  const [level, setLevel] = useState('Undergraduate');
  const [marks, setMarks] = useState(20);
  const [rewriteText, setRewriteText] = useState('');
  const [rewriteMode, setRewriteMode] = useState<'simplify' | 'grammar' | 'translate-hi' | 'translate-mr'>('simplify');
  const [diagramPrompt, setDiagramPrompt] = useState('Waterfall software development lifecycle stages');

  const abortRef = useRef<AbortController | null>(null);

  if (!doc) return null;

  const runAction = async () => {
    setError('');
    setPendingBlocks(null);
    setPendingLabels(null);
    setPreviewSummary('');

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const opts = { apiKey, model, signal: controller.signal };

      if (action === 'structure') {
        const numbered = doc.blocks.map((b, idx) => ({
          line: idx + 1,
          text: blockToPlainText(b),
        }));
        const reply = await aiImproveStructure(numbered, opts);
        const mapped = reply.labels.map((l) => {
          const blk = doc.blocks[l.line - 1]!;
          const targetType: Block['type'] =
            l.type === 'listItem'
              ? 'list'
              : l.type === 'tableRow'
              ? 'table'
              : l.type === 'note'
              ? 'box'
              : l.type;
          return { blockId: blk.id, type: targetType };
        });
        setPendingLabels(mapped);
        setPreviewSummary(`AI suggested block labels for ${mapped.length} blocks without changing a single word.`);
      } else if (action === 'generate') {
        const reply = await aiGenerateAssignment(
          { topic, subject, level, marks, types: 'Short answer, Explain, Case study', language: 'English' },
          opts
        );
        const generated: Block[] = [
          { id: `ai-t-${Date.now()}`, type: 'title', runs: [{ text: reply.title, bold: true }], aiDraft: true },
        ];
        reply.sections.forEach((sec, sIdx) => {
          generated.push({
            id: `ai-s-${Date.now()}-${sIdx}`,
            type: 'sectionBar',
            runs: [{ text: sec.heading, bold: true }],
            aiDraft: true,
          });
          sec.questions.forEach((q, qIdx) => {
            generated.push({
              id: `ai-q-${Date.now()}-${sIdx}-${qIdx}`,
              type: 'question',
              label: q.label,
              marks: q.marks,
              runs: [{ text: q.text }],
              aiDraft: true,
              children:
                doc.mode === 'worksheet'
                  ? [{ id: `ai-ans-${Date.now()}-${sIdx}-${qIdx}`, type: 'answer', kind: 'lines', lines: q.answerLines ?? 4 }]
                  : [],
            });
          });
        });
        setPendingBlocks(generated);
        setPreviewSummary(`Generated "${reply.title}" with ${generated.length} draft blocks (${reply.totalMarks} marks).`);
      } else if (action === 'addQuestions') {
        const reply = await aiAddQuestions(
          {
            sectionHeading: doc.meta.title,
            existingSummary: doc.blocks.map(blockToPlainText).join('\n').slice(0, 1200),
            count: 3,
            marksEach: 5,
          },
          opts
        );
        const added: Block[] = reply.questions.map((q, idx) => ({
          id: `ai-add-${Date.now()}-${idx}`,
          type: 'question',
          label: q.label,
          marks: q.marks,
          runs: [{ text: q.text }],
          aiDraft: true,
          children:
            doc.mode === 'worksheet'
              ? [{ id: `ai-add-ans-${Date.now()}-${idx}`, type: 'answer', kind: 'lines', lines: q.answerLines ?? 4 }]
              : [],
        }));
        setPendingBlocks(added);
        setPreviewSummary(`Drafted ${added.length} new questions to append below.`);
      } else if (action === 'rewrite') {
        const reply = await aiRewriteSelection(rewriteText, rewriteMode, opts);
        setPendingBlocks([
          { id: `ai-rw-${Date.now()}`, type: 'paragraph', runs: [{ text: reply.rewritten }], aiDraft: true },
        ]);
        setPreviewSummary(`Before: "${rewriteText.slice(0, 80)}"\n\nAfter: "${reply.rewritten}"`);
      } else if (action === 'diagram') {
        const reply = await aiDiagramFromText(diagramPrompt, opts);
        // Spec guard: must render before it can be inserted
        const svg = await renderMermaidSvg(reply.mermaid);
        const png = await svgToPngDataUrl(svg, 140);
        const assetId = `asset-ai-diag-${Date.now()}`;
        addAsset({
          id: assetId,
          mimeType: 'image/png',
          width: png.width,
          height: png.height,
          dataUrl: png.dataUrl,
          name: reply.caption ?? 'AI Diagram',
        });
        setPendingBlocks([
          {
            id: `ai-diag-${Date.now()}`,
            type: 'diagram',
            assetId,
            widthMm: 140,
            caption: reply.caption ?? 'Generated Diagram',
            mermaidSource: reply.mermaid,
            aiDraft: true,
          },
        ]);
        setPreviewSummary(`Verified Mermaid diagram rendered cleanly:\n${reply.mermaid}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed');
    } finally {
      setLoading(false);
    }
  };

  const acceptPreview = () => {
    if (pendingLabels) {
      pendingLabels.forEach((item) => changeBlockType(item.blockId, item.type));
      showToast({ message: 'Applied AI structure labels.' });
    } else if (pendingBlocks) {
      pendingBlocks.forEach((b) => addBlock(b));
      showToast({ message: `Inserted ${pendingBlocks.length} AI draft block(s).` });
    }
    setPendingBlocks(null);
    setPendingLabels(null);
    setPreviewSummary('');
  };

  return (
    <Drawer open={open} onClose={onClose} title="Gemini AI Helper (Optional)">
      {!apiKey ? (
        <div className="p-4 rounded-[14px] neu-inset flex flex-col gap-2">
          <span className="font-bold text-[14px]">Bring your own Gemini API key</span>
          <p className="text-[13px] text-[var(--muted)] m-0">
            AssignCraft never provides or stores keys on a server. Add your Google AI Studio Authorization key in Settings to enable optional AI actions.
          </p>
          <Link href="/settings/" className="text-[13px] font-bold text-[var(--accent)]">
            Open Settings →
          </Link>
        </div>
      ) : (
        <>
          <div className="p-3 rounded-[12px] bg-amber-50 border border-amber-200 text-[12px] text-[var(--warn)]">
            <strong>Privacy notice:</strong> On Google’s free tier, content sent to Gemini may be used by Google to improve its products. Student names and roll numbers are automatically stripped before sending.
            <label className="flex items-center gap-2 mt-2 font-semibold text-[var(--text)] cursor-pointer">
              <input
                type="checkbox"
                checked={privacyAck}
                onChange={(e) => setPrivacyAck(e.target.checked)}
              />
              I understand — proceed with my key ({model})
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['structure', 'Improve structure'],
                ['generate', 'Generate'],
                ['addQuestions', 'Add questions'],
                ['rewrite', 'Rewrite'],
                ['diagram', 'Diagram'],
              ] as [AiAction, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAction(key)}
                className={`px-2.5 py-1.5 rounded-[8px] text-[12px] font-semibold cursor-pointer ${
                  action === key ? 'neu-inset text-[var(--accent)]' : 'neu-raised-1'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {action === 'generate' && (
            <div className="flex flex-col gap-2.5">
              <TextField label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} />
              <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <TextField label="Level" value={level} onChange={(e) => setLevel(e.target.value)} />
                <TextField
                  label="Total marks"
                  type="number"
                  value={String(marks)}
                  onChange={(e) => setMarks(Number(e.target.value))}
                />
              </div>
            </div>
          )}

          {action === 'rewrite' && (
            <div className="flex flex-col gap-2">
              <textarea
                rows={3}
                placeholder="Paste text to rewrite or translate..."
                value={rewriteText}
                onChange={(e) => setRewriteText(e.target.value)}
                className="w-full rounded-[10px] p-2.5 neu-inset text-[13px]"
              />
              <select
                value={rewriteMode}
                onChange={(e) => setRewriteMode(e.target.value as typeof rewriteMode)}
                className="h-10 rounded-[10px] px-3 neu-inset text-[13px]"
              >
                <option value="simplify">Simplify wording</option>
                <option value="grammar">Fix grammar</option>
                <option value="translate-hi">Translate to Hindi</option>
                <option value="translate-mr">Translate to Marathi</option>
              </select>
            </div>
          )}

          {action === 'diagram' && (
            <textarea
              rows={3}
              value={diagramPrompt}
              onChange={(e) => setDiagramPrompt(e.target.value)}
              className="w-full rounded-[10px] p-2.5 neu-inset text-[13px]"
            />
          )}

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              loading={loading}
              disabled={isOffline || !privacyAck}
              icon={<Sparkles className="h-4 w-4" />}
              onClick={() => void runAction()}
            >
              {isOffline ? 'Needs internet' : 'Run AI preview'}
            </Button>
            {loading && (
              <Button
                variant="danger"
                icon={<XCircle className="h-4 w-4" />}
                onClick={() => abortRef.current?.abort()}
              >
                Cancel
              </Button>
            )}
          </div>

          {error && <p className="text-[13px] text-[var(--danger)] m-0">{error}</p>}

          {previewSummary && (
            <div className="p-3.5 rounded-[14px] neu-raised-2 flex flex-col gap-3">
              <pre className="whitespace-pre-wrap font-sans text-[13px] m-0">{previewSummary}</pre>
              <div className="flex gap-2">
                <Button variant="primary" onClick={acceptPreview}>
                  Accept & Apply
                </Button>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setPendingBlocks(null);
                    setPendingLabels(null);
                    setPreviewSummary('');
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}
