import Storage from 'expo-sqlite/kv-store';

import type { SyncState } from './engine';

const KEY = 'jotvelo-sync-v1';
/** Sync settings live outside the workspace, so backups never contain the access token. */
export async function loadSyncState(): Promise<SyncState | null> {
  const raw = await Storage.getItem(KEY);
  return raw ? (JSON.parse(raw) as SyncState) : null;
}
export async function saveSyncState(s: SyncState | null) {
  if (s) await Storage.setItem(KEY, JSON.stringify(s));
  else await Storage.removeItem(KEY);
}
