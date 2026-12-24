import type { Change, Repository } from './diff';

/**
 * Web preview repository: the whole workspace as one localStorage value (written atomically).
 * On first run it imports data saved by the HTML prototype under its legacy key `notera-v1`.
 */
const KEY = 'jotvelo-workspace-v1';
const LEGACY_KEY = 'notera-v1';

export function createRepository(): Repository {
  const ls = () => {
    if (typeof localStorage === 'undefined') throw new Error('Local storage is unavailable.');
    return localStorage;
  };
  let cache: Record<string, unknown> | null = null;

  return {
    async load() {
      const raw = ls().getItem(KEY) ?? ls().getItem(LEGACY_KEY);
      cache = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      return cache ? structuredClone(cache) : null;
    },
    async apply(changes: Change[]) {
      if (!changes.length) return;
      const next: Record<string, unknown> = structuredClone(cache ?? {});
      for (const c of changes) {
        if (c.type === 'meta') {
          if (c.json === null) delete next[c.key];
          else next[c.key] = JSON.parse(c.json);
          continue;
        }
        const list = ((next[c.kind] as { id: string }[]) ?? []).filter((r) => r.id !== c.id);
        if (c.type === 'put') list.splice(Math.min(c.pos, list.length), 0, JSON.parse(c.json));
        next[c.kind] = list;
      }
      ls().setItem(KEY, JSON.stringify(next)); // throws on quota → caller keeps previous state
      cache = next;
    },
    async snapshot(label: string, json: string) {
      ls().setItem(`jotvelo-snapshot-${label}`, json);
    },
  };
}
