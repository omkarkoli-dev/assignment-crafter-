'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import { useEditorStore } from '@/lib/storage/store';
import { Button, Drawer } from '@/components/ui';

export interface WarningsPanelProps {
  open: boolean;
  onClose: () => void;
  onJumpToBlock: (blockId: string) => void;
}

export function WarningsPanel({ open, onClose, onJumpToBlock }: WarningsPanelProps) {
  const warnings = useEditorStore((s) => s.warnings);
  const dismissed = useEditorStore((s) => s.dismissedWarningIds);
  const dismissWarning = useEditorStore((s) => s.dismissWarning);
  const applyWarningFix = useEditorStore((s) => s.applyWarningFix);

  const active = warnings.filter((w) => !dismissed.includes(w.id));

  return (
    <Drawer open={open} onClose={onClose} title={`Smart Checks (${active.length})`}>
      <p className="text-[13px] text-[var(--muted)] m-0">
        AssignCraft flags issues without changing your wording. Accept a fix or ignore any warning.
      </p>

      {active.length === 0 ? (
        <div className="p-5 rounded-[16px] neu-inset flex flex-col items-center text-center gap-2">
          <CheckCircle2 className="h-8 w-8 text-[var(--success)]" />
          <span className="font-bold text-[15px]">No active warnings</span>
          <span className="text-[13px] text-[var(--muted)]">
            Numbering, marks, durations, and structure look clean.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {active.map((w) => (
            <div
              key={w.id}
              className="p-3.5 rounded-[14px] neu-raised-2 border-l-4 border-l-[var(--warn)] flex flex-col gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-[var(--warn)] shrink-0 mt-0.5" />
                <span className="text-[13px] font-medium text-[var(--text)]">{w.message}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {w.fixable && (
                  <Button
                    variant="primary"
                    icon={<Wrench className="h-3.5 w-3.5" />}
                    onClick={() => applyWarningFix(w)}
                    className="min-h-[34px] px-3 text-[12px]"
                  >
                    {w.fixLabel ?? 'Apply fix'}
                  </Button>
                )}
                {w.blockId && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      onJumpToBlock(w.blockId!);
                      onClose();
                    }}
                    className="min-h-[34px] px-3 text-[12px]"
                  >
                    Go to block
                  </Button>
                )}
                <Button
                  variant="quiet"
                  onClick={() => dismissWarning(w.id)}
                  className="min-h-[34px] px-2.5 text-[12px]"
                >
                  Ignore
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
