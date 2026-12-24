import { useSyncExternalStore } from 'react';

import { todayLocal } from '@/domain/dates';
import { sampleWorkspace } from '@/domain/sample';
import type { Workspace } from '@/domain/types';

/**
 * Workspace store. In-memory for now; Phase 2 swaps the backing for SQLite
 * (same API: read with useWorkspace, write with update).
 */
type Listener = () => void;

let state: Workspace = sampleWorkspace(todayLocal());
const listeners = new Set<Listener>();

export const getWorkspace = () => state;

/** Apply a change immutably: the mutator edits a copy, subscribers re-render once. */
export function update(mutator: (draft: Workspace) => void) {
  const draft = structuredClone(state);
  mutator(draft);
  state = draft;
  listeners.forEach((l) => l());
}

function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useWorkspace<T>(selector: (w: Workspace) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}
