import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { normalizeWorkspace } from '@/domain/normalize';
import { getWorkspace, setWorkspace, subscribe } from '@/storage/store';

import { createInvite, createSpace, decodeInvite, detect, httpTransport, syncOnce, type SyncState } from './engine';
import { loadSyncState, saveSyncState } from './saved';

export type SyncView = { enabled: boolean; busy: boolean; role?: SyncState['role']; url?: string; waiting: number; lastSync?: string; error?: string | null };

let state: SyncState | null = null;
let busy = false;
let again = false;
let view: SyncView = { enabled: false, busy: false, waiting: 0 };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function publish() {
  view = {
    enabled: !!state,
    busy,
    role: state?.role,
    url: state?.url,
    waiting: state ? Object.keys(detect(getWorkspace(), state)).length : 0,
    lastSync: state?.lastSync,
    error: state?.error,
  };
  listeners.forEach((l) => l());
}

const newDevice = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Run one exchange now; overlapping calls are coalesced. Never throws. */
export async function syncNow() {
  if (!state) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  publish();
  const before = state;
  try {
    const { state: next } = await syncOnce(before, httpTransport(before), { read: getWorkspace, write: setWorkspace, normalize: (w) => normalizeWorkspace(w as never) });
    if (state === before) state = next; // unless sync was turned off meanwhile
  } catch (e) {
    const offline = e instanceof TypeError || /network|fetch/i.test(String((e as Error).message));
    if (state === before) state = { ...before, error: offline ? 'Offline. Changes are kept and will sync when you reconnect.' : (e as Error).message };
  }
  await saveSyncState(state);
  busy = false;
  publish();
  if (again) {
    again = false;
    void syncNow();
  }
}

function schedule(ms: number) {
  clearTimeout(timer);
  if (state) timer = setTimeout(syncNow, ms);
}

/** Start background sync: on launch, 2 s after edits, every 30 s, on reconnect and on returning to the app. */
export async function startSync() {
  state = await loadSyncState();
  publish();
  subscribe(() => {
    if (!state) return;
    publish();
    if (!busy) schedule(2000);
  });
  setInterval(() => state && !busy && syncNow(), 30_000);
  AppState.addEventListener('change', (s) => s === 'active' && syncNow());
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', () => syncNow());
  if (state) void syncNow();
}

export async function startNewSpace(url: string) {
  const base = url.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) throw new Error('Enter the server address, starting with https://');
  const { spaceId, token } = await createSpace(base);
  state = { url: base, spaceId, token, device: newDevice(), role: 'owner', cursor: 0, base: {}, pending: {} };
  await saveSyncState(state);
  await syncNow();
}

export async function joinSpace(code: string) {
  const invite = decodeInvite(code);
  if (!invite) throw new Error('That code is not a Jotvelo invite.');
  state = { ...invite, device: newDevice(), cursor: 0, base: {}, pending: {}, adopt: true };
  await saveSyncState(state);
  await syncNow();
  if (state?.error) throw new Error(state.error);
}

export async function inviteCode(role: 'editor' | 'viewer') {
  if (!state) throw new Error('Sync is off.');
  return createInvite(state, role);
}

export async function stopSync() {
  state = null;
  clearTimeout(timer);
  await saveSyncState(null);
  publish();
}

export function useSync() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => view,
    () => view,
  );
}
