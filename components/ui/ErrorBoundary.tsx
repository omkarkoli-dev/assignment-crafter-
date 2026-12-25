'use client';

import React from 'react';
import { exportWorkspaceBackup, triggerFileDownload } from '@/lib/storage/backup';
import { Button } from './Button';
import { Card } from './Card';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  async handleEmergencyBackup() {
    try {
      const json = await exportWorkspaceBackup();
      triggerFileDownload(
        new Blob([json], { type: 'application/json' }),
        `assigncraft-emergency-backup-${Date.now()}.json`
      );
    } catch {
      alert('Could not create backup. Please reload the page.');
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <Card padding="lg" className="max-w-md w-full flex flex-col gap-4">
            <h1 className="text-[22px] font-bold text-[var(--danger)] m-0">
              Something went wrong
            </h1>
            <p className="text-[14px] text-[var(--muted)] m-0">
              Your projects are still safely stored on this device. You can download a backup right now or reload AssignCraft.
            </p>
            <p className="text-[12px] font-mono p-2.5 rounded-[10px] neu-inset text-[var(--text)] m-0">
              {this.state.message}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload app
              </Button>
              <Button variant="secondary" onClick={() => void this.handleEmergencyBackup()}>
                Download backup
              </Button>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
