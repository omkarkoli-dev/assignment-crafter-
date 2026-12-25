import Dexie, { type Table } from 'dexie';
import type {
  Asset,
  AssignmentDoc,
  ProjectRecord,
  SnapshotRecord,
  TemplateRecord,
  Theme,
} from '../model/types';

export interface StoredAsset extends Asset {
  projectId: string;
}

export interface SettingRecord {
  key: string;
  value: unknown;
}

class AssignCraftDB extends Dexie {
  projects!: Table<ProjectRecord, string>;
  themes!: Table<Theme, string>;
  templates!: Table<TemplateRecord, string>;
  assets!: Table<StoredAsset, string>;
  snapshots!: Table<SnapshotRecord, number>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super('AssignCraftDB');
    this.version(1).stores({
      projects: 'id, updatedAt',
      themes: 'id, name',
      templates: 'id, name',
      assets: 'id, projectId',
      snapshots: '++seq, projectId, createdAt',
      settings: 'key',
    });
  }
}

export const db = new AssignCraftDB();

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageUsage(): Promise<{
  usedBytes: number;
  quotaBytes: number;
  percentUsed: number;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { usedBytes: 0, quotaBytes: 0, percentUsed: 0 };
  }
  try {
    const est = await navigator.storage.estimate();
    const usedBytes = est.usage ?? 0;
    const quotaBytes = est.quota ?? 0;
    const percentUsed = quotaBytes > 0 ? Math.round((usedBytes / quotaBytes) * 100) : 0;
    return { usedBytes, quotaBytes, percentUsed };
  } catch {
    return { usedBytes: 0, quotaBytes: 0, percentUsed: 0 };
  }
}

export async function saveProject(doc: AssignmentDoc): Promise<void> {
  const now = Date.now();
  const existing = await db.projects.get(doc.id);
  await db.projects.put({
    id: doc.id,
    doc,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  });

  // Save snapshot and prune to keep the last 20 snapshots per project (spec rule)
  await db.snapshots.add({
    projectId: doc.id,
    doc,
    createdAt: now,
  });

  const allSnaps = await db.snapshots
    .where('projectId')
    .equals(doc.id)
    .sortBy('createdAt');
  if (allSnaps.length > 20) {
    const toDelete = allSnaps
      .slice(0, allSnaps.length - 20)
      .map((s) => s.seq)
      .filter((seq): seq is number => typeof seq === 'number');
    if (toDelete.length > 0) {
      await db.snapshots.bulkDelete(toDelete);
    }
  }
}

export async function listProjects(): Promise<ProjectRecord[]> {
  return db.projects.orderBy('updatedAt').reverse().toArray();
}

export async function getProject(id: string): Promise<ProjectRecord | undefined> {
  return db.projects.get(id);
}

export async function deleteProject(id: string): Promise<void> {
  await db.transaction('rw', db.projects, db.snapshots, db.assets, async () => {
    await db.projects.delete(id);
    await db.snapshots.where('projectId').equals(id).delete();
    await db.assets.where('projectId').equals(id).delete();
  });
}

export async function clearAllLocalData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.projects, db.themes, db.templates, db.assets, db.snapshots, db.settings],
    async () => {
      await Promise.all([
        db.projects.clear(),
        db.themes.clear(),
        db.templates.clear(),
        db.assets.clear(),
        db.snapshots.clear(),
        db.settings.clear(),
      ]);
    }
  );
}
