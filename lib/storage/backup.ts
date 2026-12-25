import { z } from 'zod';
import { AssignmentDocSchema, ThemeSchema } from '../model/schemas';
import { createProjectFileEnvelope, migrateAssignmentDoc } from '../model/migrations';
import type { AssignmentDoc } from '../model/types';
import { db } from './db';

const WorkspaceBackupSchema = z.object({
  format: z.literal('assigncraft-workspace-backup'),
  version: z.literal(1),
  exportedAt: z.string(),
  projects: z.array(
    z.object({
      id: z.string(),
      doc: AssignmentDocSchema,
      createdAt: z.number(),
      updatedAt: z.number(),
    })
  ),
  themes: z.array(ThemeSchema),
});

/**
 * Exports all local projects and saved themes as a JSON backup file.
 * Explicitly excludes API keys and encrypted credentials.
 */
export async function exportWorkspaceBackup(): Promise<string> {
  const [projects, themes] = await Promise.all([
    db.projects.toArray(),
    db.themes.toArray(),
  ]);
  const payload = {
    format: 'assigncraft-workspace-backup' as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    projects,
    themes,
  };
  return JSON.stringify(payload, null, 2);
}

export async function restoreWorkspaceBackup(jsonText: string): Promise<{
  projectsRestored: number;
  themesRestored: number;
}> {
  const parsed = JSON.parse(jsonText) as unknown;
  const validated = WorkspaceBackupSchema.parse(parsed);

  await db.transaction('rw', db.projects, db.themes, async () => {
    for (const proj of validated.projects) {
      await db.projects.put(proj);
    }
    for (const theme of validated.themes) {
      await db.themes.put(theme);
    }
  });

  return {
    projectsRestored: validated.projects.length,
    themesRestored: validated.themes.length,
  };
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadProjectFile(doc: AssignmentDoc): void {
  const json = createProjectFileEnvelope(doc);
  const safeName = (doc.meta.title || 'assignment')
    .replace(/[^a-z0-9\-_]+/gi, '_')
    .slice(0, 60);
  triggerFileDownload(new Blob([json], { type: 'application/json' }), `${safeName}.acraft.json`);
}

export function parseUploadedProjectFile(jsonText: string): AssignmentDoc {
  return migrateAssignmentDoc(JSON.parse(jsonText) as unknown);
}
