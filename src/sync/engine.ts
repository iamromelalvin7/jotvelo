import { COLLECTIONS, type Collection } from '@/storage/diff';
import type { Workspace } from '@/domain/types';

/**
 * Sync engine: record-level, last-writer-wins replication with an offline queue.
 *
 * Every record (note, task, …) and every top-level setting is one key. `base` is the value each key
 * had at the last successful exchange; anything that differs from `base` is a local change and is
 * queued in `pending` with the time it was first seen. A failed exchange keeps the queue, so edits made
 * offline are pushed on the next successful sync. Conflicts resolve per record: the later edit
 * wins (ties broken by device id), the same rule the server applies.
 */
export type Remote = { key: string; json: string | null; clock: number; device: string };
export type Role = 'owner' | 'editor' | 'viewer';
export type SyncState = {
  url: string;
  spaceId: string;
  token: string;
  device: string;
  role?: Role;
  cursor: number;
  base: Record<string, string | null>;
  pending: Record<string, { json: string | null; clock: number }>;
  /** Joined an existing space: take its records on the first exchange. */
  adopt?: boolean;
  lastSync?: string;
  error?: string | null;
};
export interface Transport {
  pull(since: number): Promise<{ changes: Remote[]; cursor: number; role: Role }>;
  push(changes: Remote[]): Promise<{ applied: string[]; rejected: Remote[]; cursor: number }>;
}

/** Top-level keys that never leave this device. */
const LOCAL_ONLY = new Set<string>(['sync']);
const isCollection = (k: string): k is Collection => (COLLECTIONS as readonly string[]).includes(k);

export function entries(w: Workspace): Record<string, string> {
  const out: Record<string, string> = {};
  for (const kind of COLLECTIONS) for (const r of w[kind] as { id: string }[]) out[`${kind}:${r.id}`] = JSON.stringify(r);
  for (const [k, v] of Object.entries(w)) if (!isCollection(k) && v !== undefined && !LOCAL_ONLY.has(k)) out[`meta:${k}`] = JSON.stringify(v);
  return out;
}

export const wins = (a: { clock: number; device: string }, b: { clock: number; device: string }) => a.clock > b.clock || (a.clock === b.clock && a.device > b.device);

/** Queue every key whose current value differs from the last synced value. */
export function detect(w: Workspace, s: SyncState, now = Date.now()): SyncState['pending'] {
  const cur = entries(w);
  const pending = { ...s.pending };
  for (const key of new Set([...Object.keys(cur), ...Object.keys(s.base)])) {
    const value = cur[key] ?? null;
    if (value === (s.base[key] ?? null)) delete pending[key];
    else if (!pending[key] || pending[key].json !== value) pending[key] = { json: value, clock: now };
  }
  return pending;
}

/** Apply remote values to a workspace (immutably), keeping local ordering for existing records. */
export function applyRemote(w: Workspace, changes: { key: string; json: string | null }[]): Workspace {
  const next = structuredClone(w) as Record<string, unknown>;
  for (const c of changes) {
    const i = c.key.indexOf(':');
    const kind = c.key.slice(0, i);
    const id = c.key.slice(i + 1);
    if (kind === 'meta') {
      if (c.json === null) delete next[id];
      else next[id] = JSON.parse(c.json);
    } else if (isCollection(kind)) {
      const list = next[kind] as { id: string }[];
      const at = list.findIndex((r) => r.id === id);
      if (c.json === null) {
        if (at >= 0) list.splice(at, 1);
      } else if (at >= 0) list[at] = JSON.parse(c.json);
      else list.unshift(JSON.parse(c.json));
    }
  }
  return next as Workspace;
}

/**
 * One exchange: pull everything newer than the cursor, merge it, then push the queue (unless read-only).
 * A device that joined a space (`adopt`) first replaces its records with the space's, so its own sample
 * content is never uploaded. `read`/`write` access the live workspace; `normalize` cleans incoming
 * data (sanitizes HTML) and must be idempotent. On a network failure this throws and `s` is unchanged,
 * so the queue survives until the next attempt.
 */
export async function syncOnce(s: SyncState, t: Transport, io: { read: () => Workspace; write: (w: Workspace) => Promise<void>; normalize: (w: Workspace) => Workspace }, now = Date.now()) {
  const state: SyncState = { ...s, base: { ...s.base }, pending: s.adopt ? {} : detect(io.read(), s, now) };
  const pulled = await t.pull(state.cursor);
  state.role = pulled.role;
  let received = 0;

  const merge = async (changes: Remote[]) => {
    if (!changes.length) return;
    const merged = io.normalize(applyRemote(io.read(), changes));
    await io.write(merged);
    const after = entries(merged);
    for (const c of changes) {
      state.base[c.key] = after[c.key] ?? null;
      delete state.pending[c.key];
    }
    received += changes.length;
  };

  if (state.adopt) {
    const cleared = structuredClone(io.read());
    for (const kind of COLLECTIONS) (cleared as Record<string, unknown>)[kind] = [];
    const merged = io.normalize(applyRemote(cleared, pulled.changes));
    await io.write(merged);
    state.base = entries(merged);
    state.adopt = false;
    received = pulled.changes.length;
    // settings the space didn't have yet are this device's to share
    state.pending = detect(merged, { ...state, pending: {} }, now);
  } else {
    const incoming = pulled.changes.filter((c) => !(c.device === state.device && (state.base[c.key] ?? null) === c.json));
    // a newer local edit wins (it is pushed below); otherwise the remote version is taken. Viewers always take remote.
    await merge(incoming.filter((c) => state.role === 'viewer' || !state.pending[c.key] || !wins({ clock: state.pending[c.key].clock, device: state.device }, c)));
  }

  let cursor = pulled.cursor;
  if (state.role !== 'viewer') {
    const batch = Object.entries(state.pending).map(([key, p]) => ({ key, json: p.json, clock: p.clock, device: state.device }));
    if (batch.length) {
      const r = await t.push(batch);
      for (const key of r.applied) {
        state.base[key] = state.pending[key]?.json ?? null;
        delete state.pending[key];
      }
      await merge(r.rejected); // someone else's newer version
    }
  }
  return { state: { ...state, cursor, lastSync: new Date(now).toISOString(), error: null }, received };
}

export const encodeInvite = (s: Pick<SyncState, 'url' | 'spaceId' | 'token'>) => 'jv1.' + btoa(JSON.stringify({ u: s.url, s: s.spaceId, t: s.token })).replace(/=+$/, '');

export function decodeInvite(code: string): Pick<SyncState, 'url' | 'spaceId' | 'token'> | null {
  try {
    const m = /^jv1\.([A-Za-z0-9+/]+)$/.exec(code.trim());
    if (!m) return null;
    const o = JSON.parse(atob(m[1]));
    if (typeof o.u !== 'string' || !/^https?:\/\//.test(o.u) || typeof o.s !== 'string' || typeof o.t !== 'string') return null;
    return { url: o.u.replace(/\/+$/, ''), spaceId: o.s, token: o.t };
  } catch {
    return null;
  }
}

export function httpTransport(s: Pick<SyncState, 'url' | 'spaceId' | 'token'>, f: typeof fetch = fetch): Transport {
  const call = async (path: string, init?: RequestInit) => {
    const r = await f(`${s.url}/v1/spaces/${s.spaceId}${path}`, { ...init, headers: { authorization: `Bearer ${s.token}`, 'content-type': 'application/json' } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(body.error || `Sync server error ${r.status}`), { status: r.status });
    return body;
  };
  return {
    pull: (since) => call(`/changes?since=${since}`),
    push: (changes) => call('/changes', { method: 'POST', body: JSON.stringify({ changes }) }),
  };
}

export async function createSpace(url: string, f: typeof fetch = fetch) {
  const r = await f(`${url.replace(/\/+$/, '')}/v1/spaces`, { method: 'POST' });
  if (!r.ok) throw new Error(`Could not create a sync space (${r.status})`);
  return (await r.json()) as { spaceId: string; token: string };
}

export async function createInvite(s: Pick<SyncState, 'url' | 'spaceId' | 'token'>, role: 'editor' | 'viewer', f: typeof fetch = fetch) {
  const r = await f(`${s.url}/v1/spaces/${s.spaceId}/invites`, { method: 'POST', headers: { authorization: `Bearer ${s.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ role }) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || `Could not create an invite (${r.status})`);
  return encodeInvite({ ...s, token: body.token });
}
