'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Download,
  FilePlus2,
  FileUp,
  HelpCircle,
  Settings,
  Smartphone,
  Trash2,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import {
  getBuiltinTemplates,
  SAMPLE_RAW_ASSIGNMENT,
} from '@/lib/model/sampleAssignments';
import type { Mode, ProjectRecord } from '@/lib/model/types';
import { htmlToStructuredText, importFile, parseRawAssignment } from '@/lib/parse';
import {
  deleteProject,
  exportWorkspaceBackup,
  listProjects,
  saveProject,
  triggerFileDownload,
} from '@/lib/storage';
import { usePwa } from '@/components/pwa/PwaProvider';
import { Button, Card, Dialog, SegmentedControl, useToast } from '@/components/ui';

function createProjectId(): string {
  return `proj-${Date.now()}`;
}

export default function HomePage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { canInstall, isIosSafari, offlineReady, promptInstall } = usePwa();

  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<Mode>('worksheet');
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [parsing, setParsing] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const templates = getBuiltinTemplates();

  useEffect(() => {
    void listProjects().then(setProjects);
  }, []);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    // Spec rule: read rich clipboard HTML first, then plain text
    const html = e.clipboardData.getData('text/html');
    if (html && /<(table|h1|h2|h3|ul|ol|li)/i.test(html)) {
      e.preventDefault();
      const structured = htmlToStructuredText(html);
      setRawText((prev) => (prev ? `${prev}\n${structured}` : structured));
      showToast({ message: 'Pasted rich formatting from clipboard.' });
    }
  };

  const handleFormat = async () => {
    if (!rawText.trim()) {
      showToast({ message: 'Paste an assignment or load the sample first.' });
      return;
    }
    setParsing(true);
    try {
      const result = parseRawAssignment(rawText, { mode });
      await saveProject(result.doc);
      showToast({
        message: `${result.stats.blockCount} blocks detected, ${result.stats.lowConfidenceCount} to check.`,
      });
      router.push(`/editor/?id=${encodeURIComponent(result.doc.id)}`);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not parse text.',
        tone: 'danger',
      });
    } finally {
      setParsing(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setParsing(true);
    try {
      const imported = await importFile(file, mode);
      const doc = imported.kind === 'project' ? imported.doc : imported.result.doc;
      await saveProject(doc);
      router.push(`/editor/?id=${encodeURIComponent(doc.id)}`);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Import failed.',
        tone: 'danger',
      });
    } finally {
      setParsing(false);
    }
  };

  const handleOpenTemplate = async (tplDoc: ProjectRecord['doc']) => {
    const clone = structuredClone(tplDoc);
    clone.id = createProjectId();
    await saveProject(clone);
    router.push(`/editor/?id=${encodeURIComponent(clone.id)}`);
  };

  const handleDuplicateProject = async (proj: ProjectRecord) => {
    const clone = structuredClone(proj.doc);
    clone.id = createProjectId();
    clone.meta.title = `${clone.meta.title} (Copy)`;
    await saveProject(clone);
    setProjects(await listProjects());
    showToast({ message: 'Duplicated project.' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteProject(deleteTarget.id);
    setProjects(await listProjects());
    showToast({ message: `Deleted "${deleteTarget.doc.meta.title}".` });
    setDeleteTarget(null);
  };

  const handleBackup = async () => {
    const json = await exportWorkspaceBackup();
    triggerFileDownload(
      new Blob([json], { type: 'application/json' }),
      `assigncraft-backup-${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast({ message: 'Workspace backup downloaded.' });
  };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 sm:py-8">
      <div className="max-w-[1040px] mx-auto flex flex-col gap-6">
        {/* Top Header matching Home Blueprint */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.svg" alt="AssignCraft" className="h-10 w-10 rounded-[10px]" />
            <div>
              <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[var(--text)] m-0 leading-tight">
                AssignCraft
              </h1>
              <p className="text-[13px] text-[var(--muted)] m-0">
                Turn raw text into a print-ready A4 assignment.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canInstall && (
              <Button
                variant="secondary"
                icon={<Smartphone className="h-4 w-4" />}
                onClick={() => void promptInstall()}
              >
                Install app
              </Button>
            )}
            {isIosSafari && !canInstall && (
              <Button
                variant="secondary"
                icon={<Smartphone className="h-4 w-4" />}
                onClick={() => setIosGuideOpen(true)}
              >
                Install on iPhone
              </Button>
            )}
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" />}
              onClick={() => void handleBackup()}
            >
              Backup
            </Button>
            <Link
              href="/settings/"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[10px] neu-raised-1 text-[14px] font-semibold text-[var(--text)] no-underline"
            >
              <Settings className="h-4 w-4" /> Settings
            </Link>
            <Link
              href="/help/"
              aria-label="Help and privacy"
              className="inline-flex items-center justify-center h-[44px] w-[44px] rounded-[10px] neu-raised-1 text-[var(--text)] no-underline"
            >
              <HelpCircle className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Main Paste Well (240px inset well from spec blueprint) */}
        <Card padding="lg" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="raw-paste-well" className="text-[14px] font-bold text-[var(--text)]">
              Paste your assignment here
            </label>
            <div className="flex items-center gap-3 text-[12px]">
              {offlineReady && (
                <span className="inline-flex items-center gap-1 text-[var(--success)] font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Ready to work offline
                </span>
              )}
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_RAW_ASSIGNMENT)}
                className="text-[var(--accent)] font-semibold underline cursor-pointer bg-transparent border-none p-0"
              >
                Load sample assignment
              </button>
            </div>
          </div>

          <textarea
            id="raw-paste-well"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            onPaste={handlePaste}
            placeholder="Paste raw text from Word, Google Docs, WhatsApp, or PDF — or drag and drop a .docx, .txt, .md, .pdf, or .acraft.json file below."
            className="w-full h-[240px] rounded-[14px] p-4 neu-inset text-[15px] text-[var(--text)] placeholder:text-[var(--muted)] resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              ariaLabel="Output mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'worksheet', label: 'Worksheet' },
                { value: 'guideline', label: 'Guideline' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.txt,.md,.markdown,.pdf,.json,.acraft.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f);
                  e.target.value = '';
                }}
              />
              <Button
                variant="secondary"
                icon={<FileUp className="h-4 w-4" />}
                onClick={() => fileInputRef.current?.click()}
              >
                Upload file
              </Button>
              <Button
                variant="primary"
                loading={parsing}
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => void handleFormat()}
              >
                Format →
              </Button>
            </div>
          </div>
        </Card>

        {/* Recent Projects */}
        <section className="flex flex-col gap-3">
          <h2 className="text-[18px] font-bold m-0">Recent projects</h2>
          {projects.length === 0 ? (
            <Card padding="md" className="text-[14px] text-[var(--muted)]">
              No saved projects yet. Paste an assignment above, upload a file, or try the sample assignment — everything stays privately on this device.
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((proj) => (
                <Card key={proj.id} padding="md" className="flex flex-col justify-between gap-3">
                  <div>
                    <Link
                      href={`/editor/?id=${encodeURIComponent(proj.id)}`}
                      className="text-[15px] font-bold text-[var(--text)] hover:text-[var(--accent)] no-underline block truncate"
                    >
                      {proj.doc.meta.title || 'Untitled Assignment'}
                    </Link>
                    <span className="text-[12px] text-[var(--muted)]">
                      {proj.doc.mode === 'worksheet' ? 'Worksheet' : 'Guideline'} ·{' '}
                      {proj.doc.blocks.length} blocks ·{' '}
                      {new Date(proj.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Link
                      href={`/editor/?id=${encodeURIComponent(proj.id)}`}
                      className="text-[13px] font-semibold text-[var(--accent)] no-underline"
                    >
                      Open editor →
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Duplicate project"
                        onClick={() => void handleDuplicateProject(proj)}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] neu-raised-1 text-[var(--muted)] cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete project"
                        onClick={() => setDeleteTarget(proj)}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] neu-raised-1 text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Starter Templates */}
        <section className="flex flex-col gap-3 pb-8">
          <h2 className="text-[18px] font-bold m-0">Templates</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {templates.map((tpl) => (
              <Card key={tpl.id} padding="md" className="flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-bold text-[15px]">
                    <FilePlus2 className="h-4 w-4 text-[var(--accent)]" />
                    {tpl.name}
                  </div>
                  <p className="text-[13px] text-[var(--muted)] mt-1 mb-0">{tpl.description}</p>
                </div>
                <Button variant="secondary" onClick={() => void handleOpenTemplate(tpl.doc)}>
                  Use template
                </Button>
              </Card>
            ))}
          </div>
        </section>
      </div>

      {/* Delete Project Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete project?"
      >
        <p className="text-[14px] text-[var(--text)] m-0">
          This will permanently remove <strong>{deleteTarget?.doc.meta.title}</strong> and its local
          snapshots from this device.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void handleConfirmDelete()}>
            Delete project
          </Button>
        </div>
      </Dialog>

      {/* iPhone Add to Home Screen Guide */}
      <Dialog
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title="Install AssignCraft on iPhone"
      >
        <ol className="text-[14px] text-[var(--text)] pl-5 flex flex-col gap-2 m-0">
          <li>Tap the <strong>Share</strong> button in Safari’s bottom toolbar.</li>
          <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
          <li>Open AssignCraft from your Home Screen — Safari will keep your offline projects safe.</li>
        </ol>
      </Dialog>
    </div>
  );
}
