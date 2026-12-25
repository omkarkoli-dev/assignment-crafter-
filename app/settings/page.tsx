'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, ShieldAlert, Trash2, Upload, Download, RefreshCw } from 'lucide-react';
import { DEFAULT_GEMINI_MODEL, listAvailableModels } from '@/lib/ai/client';
import {
  clearAllLocalData,
  db,
  decryptSecret,
  encryptSecret,
  exportWorkspaceBackup,
  getStorageUsage,
  restoreWorkspaceBackup,
  triggerFileDownload,
  useEditorStore,
  type EncryptedPayload,
} from '@/lib/storage';
import { Button, Card, Dialog, TextField, useToast } from '@/components/ui';

export default function SettingsPage() {
  const { showToast } = useToast();
  const sessionApiKey = useEditorStore((s) => s.sessionApiKey);
  const selectedModel = useEditorStore((s) => s.selectedModel);
  const setSessionApiKey = useEditorStore((s) => s.setSessionApiKey);
  const setSelectedModel = useEditorStore((s) => s.setSelectedModel);

  const [keyInput, setKeyInput] = useState(sessionApiKey);
  const [passcode, setPasscode] = useState('');
  const [hasEncryptedKey, setHasEncryptedKey] = useState(false);
  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [models, setModels] = useState<string[]>([DEFAULT_GEMINI_MODEL]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [storage, setStorage] = useState({ usedBytes: 0, quotaBytes: 0, percentUsed: 0 });
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getStorageUsage().then(setStorage);
    void db.settings.get('encryptedGeminiKey').then((rec) => {
      setHasEncryptedKey(Boolean(rec?.value));
    });
  }, []);

  const handleUseInMemory = () => {
    setSessionApiKey(keyInput.trim());
    showToast({ message: 'Gemini key active for this session (memory only).' });
  };

  const handleRememberEncrypted = async () => {
    if (!keyInput.trim()) {
      showToast({ message: 'Enter your Gemini Authorization key first.', tone: 'warn' });
      return;
    }
    try {
      const encrypted = await encryptSecret(keyInput.trim(), passcode);
      await db.settings.put({ key: 'encryptedGeminiKey', value: encrypted });
      setSessionApiKey(keyInput.trim());
      setHasEncryptedKey(true);
      setPasscode('');
      showToast({ message: 'Key encrypted with AES-GCM and saved on this device.' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Encryption failed.',
        tone: 'danger',
      });
    }
  };

  const handleUnlockKey = async () => {
    try {
      const rec = await db.settings.get('encryptedGeminiKey');
      if (!rec?.value) return;
      const decrypted = await decryptSecret(rec.value as EncryptedPayload, unlockPasscode);
      setSessionApiKey(decrypted);
      setKeyInput(decrypted);
      setUnlockPasscode('');
      showToast({ message: 'Gemini key unlocked for this session.' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Incorrect passcode.',
        tone: 'danger',
      });
    }
  };

  const handleForgetKey = async () => {
    await db.settings.delete('encryptedGeminiKey');
    setSessionApiKey('');
    setKeyInput('');
    setHasEncryptedKey(false);
    showToast({ message: 'Gemini key forgotten and removed from device.' });
  };

  const handleRefreshModels = async () => {
    setLoadingModels(true);
    try {
      const list = await listAvailableModels(sessionApiKey || keyInput);
      setModels(list);
      showToast({ message: `Loaded ${list.length} Gemini model(s).` });
    } finally {
      setLoadingModels(false);
    }
  };

  const handleBackup = async () => {
    const json = await exportWorkspaceBackup();
    triggerFileDownload(
      new Blob([json], { type: 'application/json' }),
      `assigncraft-backup-${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast({ message: 'Backup file downloaded (API keys excluded).' });
  };

  const handleRestore = async (file: File) => {
    try {
      const res = await restoreWorkspaceBackup(await file.text());
      showToast({
        message: `Restored ${res.projectsRestored} project(s) and ${res.themesRestored} theme(s).`,
      });
      setStorage(await getStorageUsage());
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Invalid backup file.',
        tone: 'danger',
      });
    }
  };

  const handleDeleteAll = async () => {
    await clearAllLocalData();
    setSessionApiKey('');
    setKeyInput('');
    setHasEncryptedKey(false);
    setConfirmClearOpen(false);
    setStorage(await getStorageUsage());
    showToast({ message: 'All local AssignCraft data deleted.' });
  };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 sm:py-8">
      <div className="max-w-[760px] mx-auto flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[10px] neu-raised-1 text-[14px] font-semibold text-[var(--text)] no-underline"
          >
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
          <h1 className="text-[24px] font-bold m-0">Settings</h1>
        </div>

        {/* Optional Gemini API Key */}
        <Card padding="lg" className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="text-[18px] font-bold m-0">Optional Gemini API Key</h2>
          </div>
          <p className="text-[13px] text-[var(--muted)] m-0">
            AssignCraft works 100% offline without AI. If you want optional AI helpers, bring your own Google AI Studio <strong>Authorization (auth) key</strong>. Keys stay in memory by default, or encrypted locally with AES-GCM.
          </p>

          <TextField
            label="Gemini Authorization Key"
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Paste your AI Studio key"
            helpText="Never included in backups, logs, or project files."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={handleUseInMemory}>
              Use for this session
            </Button>
            {(sessionApiKey || hasEncryptedKey) && (
              <Button variant="danger" onClick={() => void handleForgetKey()}>
                Forget key
              </Button>
            )}
          </div>

          <div className="pt-3 border-t border-[var(--line)]/20 flex flex-col gap-2.5">
            <TextField
              label="Optional: Remember on this device (passcode-encrypted)"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Choose a passcode (min 4 chars)"
              helpText="Encrypted with Web Crypto AES-GCM + PBKDF2. A forgotten passcode cannot be recovered."
            />
            <div>
              <Button variant="secondary" onClick={() => void handleRememberEncrypted()}>
                Encrypt & Remember on Device
              </Button>
            </div>
          </div>

          {hasEncryptedKey && !sessionApiKey && (
            <div className="p-3.5 rounded-[12px] neu-inset flex flex-col gap-2">
              <span className="text-[13px] font-bold">Encrypted key found on this device</span>
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="Enter passcode to unlock"
                  value={unlockPasscode}
                  onChange={(e) => setUnlockPasscode(e.target.value)}
                  className="flex-1 h-[44px] rounded-[10px] px-3 neu-inset"
                />
                <Button variant="primary" onClick={() => void handleUnlockKey()}>
                  Unlock
                </Button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--line)]/20 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1.5 flex-1 min-w-[200px]">
              <span className="text-[13px] font-semibold">Gemini model</span>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="h-[44px] rounded-[10px] px-3 neu-inset text-[14px]"
              >
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant="secondary"
              loading={loadingModels}
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void handleRefreshModels()}
            >
              Load models
            </Button>
          </div>
        </Card>

        {/* Device Storage & Backup */}
        <Card padding="lg" className="flex flex-col gap-4">
          <h2 className="text-[18px] font-bold m-0">Device Storage & Backup</h2>
          <p className="text-[13px] text-[var(--muted)] m-0">
            Used: <strong>{(storage.usedBytes / (1024 * 1024)).toFixed(2)} MB</strong>{' '}
            {storage.quotaBytes > 0
              ? `of ${(storage.quotaBytes / (1024 * 1024)).toFixed(0)} MB (${storage.percentUsed}%)`
              : ''}
            . Clearing browser site data removes local projects, so keep periodic backups.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" />}
              onClick={() => void handleBackup()}
            >
              Download full backup
            </Button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleRestore(f);
                e.target.value = '';
              }}
            />
            <Button
              variant="secondary"
              icon={<Upload className="h-4 w-4" />}
              onClick={() => restoreInputRef.current?.click()}
            >
              Restore backup
            </Button>
          </div>
        </Card>

        {/* Danger Zone */}
        <Card padding="lg" className="flex flex-col gap-3 border border-[var(--danger)]/30">
          <div className="flex items-center gap-2 text-[var(--danger)]">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-[18px] font-bold m-0">Delete all local data</h2>
          </div>
          <p className="text-[13px] text-[var(--muted)] m-0">
            Removes every project, saved theme, snapshot, asset, and encrypted key from this browser.
          </p>
          <div>
            <Button
              variant="danger"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => setConfirmClearOpen(true)}
            >
              Delete all data
            </Button>
          </div>
        </Card>
      </div>

      <Dialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Delete all local data?"
      >
        <p className="text-[14px] m-0">
          This permanently erases all assignments, custom themes, snapshots, and any saved Gemini key on this device. This cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={() => setConfirmClearOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void handleDeleteAll()}>
            Yes, delete everything
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
