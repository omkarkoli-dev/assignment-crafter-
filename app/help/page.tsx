import Link from 'next/link';
import { ArrowLeft, ShieldCheck, WifiOff, Keyboard } from 'lucide-react';
import { Card } from '@/components/ui';

export default function HelpPage() {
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
          <h1 className="text-[24px] font-bold m-0">Help & Privacy</h1>
        </div>

        <Card padding="lg" className="flex flex-col gap-2">
          <div className="flex items-center gap-2 font-bold text-[16px]">
            <ShieldCheck className="h-5 w-5 text-[var(--success)]" />
            Privacy-First, Local-Only Architecture
          </div>
          <p className="text-[14px] text-[var(--muted)] m-0">
            AssignCraft has no backend server, no database, no accounts, and no analytics. Parsing, editing, IndexedDB storage, DOCX export, and PDF export run entirely on your device. Only optional Gemini AI actions contact <code>generativelanguage.googleapis.com</code> using your own API key.
          </p>
        </Card>

        <Card padding="lg" className="flex flex-col gap-2">
          <div className="flex items-center gap-2 font-bold text-[16px]">
            <WifiOff className="h-5 w-5 text-[var(--accent)]" />
            Installing for Offline Use
          </div>
          <p className="text-[14px] text-[var(--muted)] m-0">
            On Android and desktop Chrome/Edge, click <strong>Install app</strong> on the Home screen. On iPhone Safari, tap <strong>Share → Add to Home Screen</strong> so iOS keeps your offline storage safe.
          </p>
        </Card>

        <Card padding="lg" className="flex flex-col gap-2">
          <div className="flex items-center gap-2 font-bold text-[16px]">
            <Keyboard className="h-5 w-5 text-[var(--accent)]" />
            Keyboard Shortcuts
          </div>
          <ul className="text-[14px] text-[var(--text)] pl-5 m-0 flex flex-col gap-1">
            <li><strong>Ctrl + Z</strong> — Undo</li>
            <li><strong>Ctrl + Shift + Z</strong> — Redo</li>
            <li><strong>Ctrl + K</strong> — Open Command Menu</li>
            <li><strong>Esc</strong> — Close active drawer or dialog</li>
          </ul>
        </Card>

        <p className="text-[12px] text-[var(--muted)] text-center">
          AssignCraft v{process.env.NEXT_PUBLIC_APP_VERSION ?? '1.0.0'} · Static Export · Local-First PWA
        </p>
      </div>
    </div>
  );
}
