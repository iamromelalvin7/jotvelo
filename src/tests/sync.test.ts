import { sampleWorkspace } from '@/domain/sample';
import type { Workspace } from '@/domain/types';
import { decodeInvite, detect, encodeInvite, syncOnce, wins, type Remote, type SyncState, type Transport } from '@/sync/engine';

/** In-memory server with the same rules as server/sync-server.mjs. */
function memoryServer() {
  let seq = 0;
  const records = new Map<string, Remote & { rev: number }>();
  let offline = false;
  const transport = (role: 'owner' | 'editor' | 'viewer' = 'editor'): Transport => ({
    async pull(since) {
      if (offline) throw new Error('Network request failed');
      return { changes: [...records.values()].filter((r) => r.rev > since).sort((a, b) => a.rev - b.rev), cursor: seq, role };
    },
    async push(changes) {
      if (offline) throw new Error('Network request failed');
      if (role === 'viewer') throw new Error('read-only');
      const applied: string[] = [];
      const rejected: Remote[] = [];
      for (const c of changes) {
        const cur = records.get(c.key);
        if (!cur || wins(c, cur)) {
          records.set(c.key, { ...c, rev: ++seq });
          applied.push(c.key);
        } else rejected.push(cur);
      }
      return { applied, rejected, cursor: seq };
    },
  });
  return { transport, setOffline: (v: boolean) => (offline = v), records };
}

function device(name: string, w: Workspace, adopt = name !== 'A') {
  let ws = w;
  let state: SyncState = { url: 'http://x', spaceId: 's', token: 't', device: name, cursor: 0, base: {}, pending: {}, adopt };
  return {
    get w() {
      return ws;
    },
    edit(f: (w: Workspace) => void) {
      ws = structuredClone(ws);
      f(ws);
    },
    get state() {
      return state;
    },
    async sync(t: Transport, now: number) {
      const r = await syncOnce(state, t, { read: () => ws, write: async (n) => void (ws = n), normalize: (n) => n }, now);
      state = r.state;
      return r;
    },
  };
}

const empty = (): Workspace => ({ ...sampleWorkspace('2026-12-24'), notes: [], trash: [], journal: [], tasks: [], habits: [], goals: [], projects: [] });
const note = (id: string, title: string) => ({ ...sampleWorkspace('2026-12-24').notes[0], id, title });

describe('sync engine', () => {
  it('replicates creates, edits and deletes between two devices', async () => {
    const srv = memoryServer();
    const a = device('A', empty());
    const b = device('B', empty());
    a.edit((w) => w.notes.push(note('n1', 'Hello')));
    await a.sync(srv.transport(), 1000);
    await b.sync(srv.transport(), 1001);
    expect(b.w.notes.map((n) => n.title)).toEqual(['Hello']);

    b.edit((w) => (w.notes[0].title = 'Hello from B'));
    await b.sync(srv.transport(), 2000);
    await a.sync(srv.transport(), 2001);
    expect(a.w.notes[0].title).toBe('Hello from B');

    a.edit((w) => (w.notes = []));
    await a.sync(srv.transport(), 3000);
    await b.sync(srv.transport(), 3001);
    expect(b.w.notes).toEqual([]);
    expect(Object.keys(a.state.pending)).toEqual([]);
  });

  it('queues edits while offline and pushes them when back online', async () => {
    const srv = memoryServer();
    const a = device('A', empty());
    const b = device('B', empty());
    await a.sync(srv.transport(), 1);
    await b.sync(srv.transport(), 1);
    srv.setOffline(true);
    a.edit((w) => w.tasks.push({ id: 't1', title: 'Offline task', date: '', priority: 'Normal', done: false, subtasks: [] } as never));
    await expect(a.sync(srv.transport(), 100)).rejects.toThrow('Network');
    // state is unchanged on failure; the next detect still finds the change
    expect(Object.keys(detect(a.w, a.state))).toContain('tasks:t1');
    srv.setOffline(false);
    await a.sync(srv.transport(), 200);
    await b.sync(srv.transport(), 201);
    expect(b.w.tasks.map((t) => t.title)).toEqual(['Offline task']);
  });

  it('resolves concurrent edits to the same record: the later edit wins on every device', async () => {
    const srv = memoryServer();
    const a = device('A', empty());
    const b = device('B', empty());
    a.edit((w) => w.notes.push(note('n1', 'Original')));
    await a.sync(srv.transport(), 10);
    await b.sync(srv.transport(), 11);
    a.edit((w) => (w.notes[0].title = 'A (earlier)'));
    b.edit((w) => (w.notes[0].title = 'B (later)'));
    await b.sync(srv.transport(), 30); // later clock pushes first
    await a.sync(srv.transport(), 20); // A's edit is older: rejected, B's version applied
    await b.sync(srv.transport(), 31);
    expect(a.w.notes[0].title).toBe('B (later)');
    expect(b.w.notes[0].title).toBe('B (later)');
  });

  it('keeps independent edits to different records from both devices', async () => {
    const srv = memoryServer();
    const a = device('A', empty());
    const b = device('B', empty());
    a.edit((w) => w.notes.push(note('n1', 'One'), note('n2', 'Two')));
    await a.sync(srv.transport(), 10);
    await b.sync(srv.transport(), 11);
    a.edit((w) => (w.notes.find((n) => n.id === 'n1')!.title = 'One edited by A'));
    b.edit((w) => (w.notes.find((n) => n.id === 'n2')!.title = 'Two edited by B'));
    await a.sync(srv.transport(), 20);
    await b.sync(srv.transport(), 21);
    await a.sync(srv.transport(), 22);
    for (const d of [a, b]) expect(d.w.notes.map((n) => n.title).sort()).toEqual(['One edited by A', 'Two edited by B']);
  });

  it('a viewer receives changes but never pushes', async () => {
    const srv = memoryServer();
    const owner = device('A', empty());
    const viewer = device('V', empty());
    owner.edit((w) => w.notes.push(note('n1', 'Shared')));
    await owner.sync(srv.transport('owner'), 1);
    await viewer.sync(srv.transport('viewer'), 2);
    expect(viewer.w.notes[0].title).toBe('Shared');
    viewer.edit((w) => (w.notes[0].title = 'Viewer edit'));
    await viewer.sync(srv.transport('viewer'), 3);
    expect(viewer.state.role).toBe('viewer');
    expect([...srv.records.values()].find((r) => r.key === 'notes:n1')!.json).toContain('Shared');
    owner.edit((w) => (w.notes[0].title = 'Owner update'));
    await owner.sync(srv.transport('owner'), 4);
    await viewer.sync(srv.transport('viewer'), 5);
    expect(viewer.w.notes[0].title).toBe('Owner update');
  });

  it('a joining device adopts the space instead of uploading its own sample content', async () => {
    const srv = memoryServer();
    const a = device('A', empty());
    a.edit((w) => w.notes.push(note('n1', 'Real note')));
    await a.sync(srv.transport(), 1);
    const b = device('B', sampleWorkspace('2026-12-24')); // fresh install with sample notes
    await b.sync(srv.transport(), 2);
    expect(b.w.notes.map((n) => n.title)).toEqual(['Real note']);
    await a.sync(srv.transport(), 3);
    expect(a.w.notes.map((n) => n.title)).toEqual(['Real note']);
    expect(b.state.adopt).toBe(false);
  });

  it('a newer local edit made while offline beats an older remote edit', async () => {
    const srv = memoryServer();
    const a = device('A', empty());
    a.edit((w) => w.notes.push(note('n1', 'v0')));
    await a.sync(srv.transport(), 1);
    const b = device('B', empty());
    await b.sync(srv.transport(), 2);
    a.edit((w) => (w.notes[0].title = 'A at 10'));
    await a.sync(srv.transport(), 10);
    b.edit((w) => (w.notes[0].title = 'B at 20'));
    await b.sync(srv.transport(), 20); // pulls A's older edit, keeps its own newer one, pushes it
    await a.sync(srv.transport(), 21);
    expect(a.w.notes[0].title).toBe('B at 20');
    expect(b.w.notes[0].title).toBe('B at 20');
  });

  it('invite codes round-trip and reject garbage', () => {
    const code = encodeInvite({ url: 'https://sync.example.com', spaceId: 'abc', token: 'tok' });
    expect(decodeInvite(code)).toEqual({ url: 'https://sync.example.com', spaceId: 'abc', token: 'tok' });
    expect(decodeInvite('nope')).toBeNull();
    expect(decodeInvite('jv1.' + btoa(JSON.stringify({ u: 'javascript:alert(1)', s: 'a', t: 'b' })).replace(/=+$/, ''))).toBeNull();
  });
});
