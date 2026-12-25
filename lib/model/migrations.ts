import { AssignmentDocSchema, ProjectFileSchema } from './schemas';
import { CLASSIC_ACADEMIC_THEME } from './defaultTheme';
import type { AssignmentDoc } from './types';

export const CURRENT_SCHEMA_VERSION = 1 as const;

/**
 * Migrates any older or raw project JSON into the current AssignmentDoc v1 schema.
 * Throws a readable ZodError if the payload is structurally invalid.
 */
export function migrateAssignmentDoc(raw: unknown): AssignmentDoc {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid project file: expected a JSON object.');
  }

  // Unwrap `.acraft.json` envelope if present
  const wrapped = ProjectFileSchema.safeParse(raw);
  if (wrapped.success) {
    return wrapped.data.doc;
  }

  const candidate = { ...(raw as Record<string, unknown>) };

  // Upgrade unversioned (v0) drafts gracefully
  if (candidate.schemaVersion === undefined || candidate.schemaVersion === 0) {
    candidate.schemaVersion = 1;
  }
  if (!candidate.theme) {
    candidate.theme = structuredClone(CLASSIC_ACADEMIC_THEME);
  }
  if (!candidate.assets) {
    candidate.assets = {};
  }
  if (!candidate.mode) {
    candidate.mode = 'worksheet';
  }

  return AssignmentDocSchema.parse(candidate);
}

export function createProjectFileEnvelope(doc: AssignmentDoc): string {
  const payload = {
    format: 'assigncraft-project' as const,
    exportedAt: new Date().toISOString(),
    doc,
  };
  return JSON.stringify(payload, null, 2);
}
