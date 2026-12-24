import { useSyncExternalStore } from 'react';

import { todayLocal } from '@/domain/dates';
import { normalizeWorkspace } from '@/domain/normalize';
import { sampleWorkspace } from '@/domain/sample';
import type { Workspace } from '@/domain/types';

import { diffWorkspace, memoryRepository, type Repository } from './diff';

/**
 * Workspace store: one in-memory workspace, persisted through a Repository.
 * - update() applies a change immediately (UI never waits on disk) and queues a save.
 * - Saves are serialized and diffed against the last state that actually reached disk,
 *   so a failed save is retried by the next one and never silently loses edits.
 */
export type StorageStatus = { phase: 'loading' | 'ready' | 'error'; saveError: string | null; loadError: string | null };

let state: Workspace = sampleWorkspace(todayLocal());
let persisted: Workspace | null = null;
let repo: Repository = memoryRepository();
let status: StorageStatus = { phase: 'loading', saveError: null, loadError: null };
let queue: Promise<void> = Promise.resolve();

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getWorkspace = () => state;
export const getStorageStatus = () => status;

function setStatus(patch: Partial<StorageStatus>) {
  status = { ...status, ...patch };
  emit();
}

function persist(): Promise<void> {
  const target = state;
  // chain on a settled queue: a previous failure must never block later saves
  queue = queue.catch(() => undefined).then(async () => {
    const changes = diffWorkspace(persisted, target);
    if (!changes.length) return;
    try {
      await repo.apply(changes);
      persisted = target;
      if (status.saveError) setStatus({ saveError: null });
    } catch (e) {
      setStatus({ saveError: e instanceof Error ? e.message : 'Storage is unavailable.' });
      throw e;
    }
  });
  return queue.catch(() => undefined) as Promise<void>;
}

/** Load (or create) the workspace. Safe to call once at startup. */
export async function initStore(repository: Repository, today = todayLocal()) {
  repo = repository;
  try {
    const raw = await repo.load();
    if (raw) {
      persisted = structuredClone(raw) as Workspace; // exactly what is on disk
      state = normalizeWorkspace(raw, today);
      // normalization may have migrated something (Study folder, idea boards): write it back
      await persist();
    } else {
      state = sampleWorkspace(today);
      persisted = null;
      await persist();
    }
    setStatus({ phase: 'ready' });
  } catch (e) {
    // Keep working in memory so nothing typed is lost; the UI shows the problem and offers export.
    setStatus({ phase: 'error', loadError: e instanceof Error ? e.message : 'Could not open the workspace.' });
  }
}

/** Apply a change immutably; resolves after the save attempt (check status for failures). */
export function update(mutator: (draft: Workspace) => void): Promise<void> {
  const draft = structuredClone(state);
  mutator(draft);
  state = draft;
  emit();
  return persist();
}

/** Replace everything (backup restore). Keeps a recoverable snapshot of the current workspace first. */
export async function replaceWorkspace(next: Workspace) {
  await repo.snapshot('before-restore', JSON.stringify(state));
  state = next;
  emit();
  await persist();
}

/** Replace the workspace with merged sync data (no snapshot: every merged record is still on the server). */
export function setWorkspace(next: Workspace) {
  state = next;
  emit();
  return persist();
}

/** Wait for queued saves (used by tests and before export). */
export const flush = () => queue.catch(() => undefined);

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useWorkspace<T>(selector: (w: Workspace) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

export function useStorageStatus() {
  return useSyncExternalStore(subscribe, () => status, () => status);
}
