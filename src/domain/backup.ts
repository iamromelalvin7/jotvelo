import { todayLocal } from './dates';
import { normalizeWorkspace } from './normalize';
import { sampleWorkspace } from './sample';
import type { Workspace } from './types';

/**
 * Workspace JSON backup, compatible with the prototype's export (same top-level shape).
 * Locked entries are included only as ciphertext (vaultConfig); decrypted data never exists here.
 */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export function exportWorkspace(w: Workspace): string {
  return JSON.stringify(w, null, 2);
}

export const backupFileName = (today = todayLocal()) => `jotvelo-backup-${today}.json`;

export class BackupError extends Error {}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isStr = (v: unknown): v is string => typeof v === 'string';

/**
 * Parse and validate a backup WITHOUT touching the current workspace.
 * Returns a normalized, sanitized workspace ready to replace the current one, or throws BackupError.
 */
export function parseBackup(text: string, today = todayLocal()): Workspace {
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError('This backup is larger than 50 MB.');
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not valid JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new BackupError('Invalid Jotvelo backup file.');

  // Same minimum contract as the prototype's importData (l.118), plus per-record checks.
  for (const k of ['notes', 'journal', 'tasks', 'habits', 'goals', 'folders']) {
    if (!Array.isArray(data[k])) throw new BackupError(`Invalid Jotvelo backup file (missing ${k}).`);
  }
  if (!data.moods || typeof data.moods !== 'object') throw new BackupError('Invalid Jotvelo backup file (missing moods).');

  const recordLists = ['notes', 'journal', 'tasks', 'habits', 'goals', 'projects', 'trash', 'databases'] as const;
  for (const k of recordLists) {
    const list = data[k];
    if (list === undefined) continue;
    if (!Array.isArray(list)) throw new BackupError(`Invalid Jotvelo backup file (${k} is not a list).`);
    const ids = new Set<string>();
    for (const r of list as Record<string, unknown>[]) {
      if (!r || typeof r !== 'object' || !isStr(r.id) || !r.id) throw new BackupError(`A record in ${k} has no id.`);
      if (ids.has(r.id)) throw new BackupError(`Duplicate id in ${k}.`);
      ids.add(r.id);
      if (r.title !== undefined && !isStr(r.title)) throw new BackupError(`A record in ${k} has an invalid title.`);
      if (r.date && (!isStr(r.date) || !DATE.test(r.date))) throw new BackupError(`A record in ${k} has an invalid date.`);
    }
  }
  if ((data.notes as { title: unknown }[]).some((n) => !isStr(n.title))) throw new BackupError('A note has an invalid title.');
  const vault = data.vaultConfig as Record<string, unknown> | undefined;
  if (vault !== undefined && !(vault && isStr(vault.salt) && isStr(vault.iv) && isStr(vault.data))) {
    throw new BackupError('The locked entries in this backup are damaged.');
  }

  // Like the prototype, migrate the backup's own folders before defaults are filled in.
  const merged = { ...structuredClone(sampleWorkspace(today)), ...data, studyFolderRemoved: !!data.studyFolderRemoved } as Record<string, unknown>;
  return normalizeWorkspace(merged, today); // also sanitizes every body
}
