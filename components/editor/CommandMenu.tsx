'use client';

import React, { useMemo, useState } from 'react';
import { Dialog } from '@/components/ui';

export interface CommandItem {
  id: string;
  label: string;
  shortcut?: string;
  onRun: () => void;
}

export interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
  commands: CommandItem[];
}

export function CommandMenu({ open, onClose, commands }: CommandMenuProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q));
  }, [commands, query]);

  return (
    <Dialog open={open} onClose={onClose} title="Command Menu (Ctrl+K)" maxWidthClass="max-w-[460px]">
      <input
        type="text"
        autoFocus
        placeholder="Type a command…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full h-[44px] rounded-[10px] px-3.5 neu-inset text-[15px]"
      />
      <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto">
        {filtered.map((cmd) => (
          <button
            key={cmd.id}
            type="button"
            onClick={() => {
              cmd.onRun();
              setQuery('');
              onClose();
            }}
            className="flex items-center justify-between px-3.5 py-2.5 rounded-[10px] neu-raised-1 text-left text-[14px] font-medium cursor-pointer"
          >
            <span>{cmd.label}</span>
            {cmd.shortcut && (
              <span className="text-[11px] font-mono text-[var(--muted)]">{cmd.shortcut}</span>
            )}
          </button>
        ))}
        {filtered.length === 0 && (
          <span className="text-[13px] text-[var(--muted)] text-center py-4">
            No matching commands.
          </span>
        )}
      </div>
    </Dialog>
  );
}
