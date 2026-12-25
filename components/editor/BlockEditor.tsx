'use client';

import React from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Plus, Trash2 } from 'lucide-react';
import { useEditorStore } from '@/lib/storage/store';
import { Button, Card } from '@/components/ui';
import { BlockCard } from './BlockCard';
import { createEmptyBlock } from './OutlineRail';

export function BlockEditor() {
  const doc = useEditorStore((s) => s.doc);
  const selectedBlockIds = useEditorStore((s) => s.selectedBlockIds);
  const reorderBlocks = useEditorStore((s) => s.reorderBlocks);
  const addBlock = useEditorStore((s) => s.addBlock);
  const deleteBlocks = useEditorStore((s) => s.deleteBlocks);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!doc) return null;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderBlocks(String(active.id), String(over.id));
    }
  };

  if (doc.blocks.length === 0) {
    return (
      <div className="flex-1 p-6 flex items-center justify-center">
        <Card padding="lg" className="max-w-md w-full text-center flex flex-col items-center gap-3">
          <h2 className="text-[18px] font-bold m-0">Your document is empty</h2>
          <p className="text-[14px] text-[var(--muted)] m-0">
            Add your first block to start building your A4 worksheet or guideline.
          </p>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => addBlock(createEmptyBlock('title'))}>
              Add your first block
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <main className="flex-1 min-w-0 overflow-y-auto p-3 sm:p-5 flex flex-col gap-3">
      {selectedBlockIds.length > 0 && (
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-2 rounded-[12px] neu-raised-3">
          <span className="text-[13px] font-semibold">
            {selectedBlockIds.length} block{selectedBlockIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="danger"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => deleteBlocks(selectedBlockIds)}
            >
              Delete selected
            </Button>
            <Button variant="quiet" onClick={clearSelection}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={doc.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2 max-w-[780px] w-full mx-auto pb-20">
            {doc.blocks.map((block, index) => (
              <React.Fragment key={block.id}>
                <BlockCard
                  block={block}
                  selected={selectedBlockIds.includes(block.id)}
                />
                <div className="flex justify-center opacity-50 hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    aria-label="Insert block below"
                    onClick={() => addBlock(createEmptyBlock('paragraph'), index)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--accent)] neu-raised-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add block
                  </button>
                </div>
              </React.Fragment>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </main>
  );
}
