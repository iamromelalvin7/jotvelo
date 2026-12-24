import type { Workspace } from '@/domain/types';

/** Record collections stored one row per record; everything else is a "meta" value. */
export const COLLECTIONS = ['notes', 'trash', 'journal', 'tasks', 'habits', 'goals', 'projects', 'databases'] as const;
export type Collection = (typeof COLLECTIONS)[number];

export type Change =
  | { type: 'put'; kind: Collection; id: string; json: string; pos: number }
  | { type: 'delete'; kind: Collection; id: string }
  | { type: 'meta'; key: string; json: string | null };

const isCollection = (k: string): k is Collection => (COLLECTIONS as readonly string[]).includes(k);

/**
 * Minimal set of writes turning `prev` into `next`. Records are compared by id + JSON,
 * so a single edit writes a single row; `pos` keeps the user's ordering.
 */
export function diffWorkspace(prev: Workspace | null, next: Workspace): Change[] {
  const changes: Change[] = [];
  for (const kind of COLLECTIONS) {
    const before = new Map((prev?.[kind] ?? []).map((r, i) => [r.id, { json: JSON.stringify(r), pos: i }]));
    const seen = new Set<string>();
    next[kind].forEach((r, pos) => {
      seen.add(r.id);
      const json = JSON.stringify(r);
      const old = before.get(r.id);
      if (!old || old.json !== json || old.pos !== pos) changes.push({ type: 'put', kind, id: r.id, json, pos });
    });
    for (const id of before.keys()) if (!seen.has(id)) changes.push({ type: 'delete', kind, id });
  }
  const keys = new Set([...Object.keys(prev ?? {}), ...Object.keys(next)].filter((k) => !isCollection(k)));
  for (const key of keys) {
    const a = prev ? JSON.stringify(prev[key]) : undefined;
    const b = next[key] === undefined ? undefined : JSON.stringify(next[key]);
    if (a !== b) changes.push({ type: 'meta', key, json: b ?? null });
  }
  return changes;
}

export function assemble(rows: { kind: string; json: string }[], meta: { key: string; json: string }[]): Record<string, unknown> {
  const w: Record<string, unknown> = {};
  for (const m of meta) w[m.key] = JSON.parse(m.json);
  for (const kind of COLLECTIONS) w[kind] = [];
  for (const r of rows) if (isCollection(r.kind)) (w[r.kind] as unknown[]).push(JSON.parse(r.json));
  return w;
}

export interface Repository {
  /** Raw stored workspace (not yet normalized), or null on first launch. */
  load(): Promise<Record<string, unknown> | null>;
  /** Apply changes atomically; must throw (and change nothing) on failure. */
  apply(changes: Change[]): Promise<void>;
  /** Keep a full copy aside (used before restoring a backup). */
  snapshot(label: string, json: string): Promise<void>;
}

/** In-memory repository for tests and as a last-resort fallback. */
export function memoryRepository(initial: Record<string, unknown> | null = null): Repository & { data: () => Record<string, unknown> | null } {
  let rows = new Map<string, { kind: string; json: string; pos: number }>();
  let meta = new Map<string, string>();
  if (initial) {
    for (const kind of COLLECTIONS) ((initial[kind] as { id: string }[]) ?? []).forEach((r, pos) => rows.set(kind + ':' + r.id, { kind, json: JSON.stringify(r), pos }));
    for (const [k, v] of Object.entries(initial)) if (!isCollection(k)) meta.set(k, JSON.stringify(v));
  }
  const read = () =>
    rows.size || meta.size
      ? assemble([...rows.values()].sort((a, b) => a.pos - b.pos), [...meta].map(([key, json]) => ({ key, json })))
      : null;
  return {
    data: read,
    async load() {
      return read();
    },
    async apply(changes) {
      const r = new Map(rows);
      const m = new Map(meta);
      for (const c of changes) {
        if (c.type === 'put') r.set(c.kind + ':' + c.id, { kind: c.kind, json: c.json, pos: c.pos });
        else if (c.type === 'delete') r.delete(c.kind + ':' + c.id);
        else if (c.json === null) m.delete(c.key);
        else m.set(c.key, c.json);
      }
      rows = r;
      meta = m;
    },
    async snapshot() {},
  };
}
