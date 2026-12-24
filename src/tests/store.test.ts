import { clearSamples, toggleHabit, toggleTask } from '@/domain/actions';
import { bestStreak, currentStreak, weekCount } from '@/domain/habits';
import { sampleWorkspace } from '@/domain/sample';
import type { Repository } from '@/storage/diff';
import { memoryRepository } from '@/storage/diff';
import { flush, getStorageStatus, getWorkspace, initStore, update } from '@/storage/store';

const TODAY = '2026-12-24';

beforeEach(async () => {
  await initStore(memoryRepository(), TODAY);
});

describe('store persistence', () => {
  it('creates the sample workspace on first launch and persists it', async () => {
    const repo = memoryRepository();
    await initStore(repo, TODAY);
    expect(getWorkspace().notes.map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
    expect(repo.data()?.notes).toHaveLength(3);
  });

  it('survives a reload with edits, special characters and multiple tags', async () => {
    const repo = memoryRepository();
    await initStore(repo, TODAY);
    await update((w) => {
      w.notes.unshift({ id: 'x1', title: 'Ünïcødé & <quotes> "ok"', body: '<p>a</p>', folder: 'Work', tags: 'one, two, three', date: TODAY, pinned: false, links: [], files: [], versions: [] });
    });
    await initStore(repo, TODAY); // simulate app restart
    const n = getWorkspace().notes.find((x) => x.id === 'x1')!;
    expect(n.title).toBe('Ünïcødé & <quotes> "ok"');
    expect(n.tags).toBe('one, two, three');
    expect(getWorkspace().notes[0].id).toBe('x1'); // order kept
  });

  it('keeps edits in memory and reports the error when a save fails, then retries', async () => {
    const inner = memoryRepository();
    let fail = false;
    const flaky: Repository = { ...inner, apply: (c) => (fail ? Promise.reject(new Error('disk full')) : inner.apply(c)) };
    await initStore(flaky, TODAY);
    fail = true;
    await update((w) => {
      w.name = 'Ama';
    });
    expect(getWorkspace().name).toBe('Ama');
    expect(getStorageStatus().saveError).toBe('disk full');
    fail = false;
    await update((w) => {
      w.theme = 'dark';
    });
    expect(getStorageStatus().saveError).toBeNull();
    await initStore(flaky, TODAY);
    expect(getWorkspace().name).toBe('Ama'); // the failed edit was saved by the retry
    expect(getWorkspace().theme).toBe('dark');
  });

  it('migrates legacy data on load and writes the migration back', async () => {
    const legacy = { ...sampleWorkspace(TODAY), studyFolderRemoved: false, folders: ['Study', 'Work'] } as Record<string, unknown>;
    (legacy.notes as { folder: string }[])[0].folder = 'Study';
    legacy.boards = [{ id: 'b1', title: 'Old board', nodes: [{ id: 'a', title: 'Idea A' }, { id: 'b', title: 'Idea B', note: 'n2' }], edges: [['a', 'b']] }];
    const repo = memoryRepository(legacy);
    await initStore(repo, TODAY);
    const w = getWorkspace();
    expect(w.folders).not.toContain('Study');
    expect(w.notes.find((n) => n.id === 'n1')!.folder).toBe('Personal');
    const recovered = w.notes.find((n) => n.title === 'Old board')!;
    expect(recovered.body).toContain('Idea A');
    expect(recovered.body).toContain('Idea A — Idea B');
    expect(recovered.links).toEqual(['n2']);
    expect(w.boards).toEqual([]);
    expect(repo.data()?.studyFolderRemoved).toBe(true);
  });
});

describe('tasks', () => {
  it('creates exactly one successor for a repeating task, with month clamping and reset subtasks', async () => {
    await update((w) => {
      w.tasks.push({ id: 'r1', title: 'Pay rent', date: '2026-01-31', repeat: 'Monthly', priority: 'Normal', done: false, subtasks: [{ title: 'Transfer', done: true }] });
    });
    toggleTask('r1');
    toggleTask('r1'); // reopen
    toggleTask('r1'); // complete again: no second successor
    await flush();
    const rent = getWorkspace().tasks.filter((t) => t.title === 'Pay rent');
    expect(rent).toHaveLength(2);
    const next = rent.find((t) => t.id !== 'r1')!;
    expect(next.date).toBe('2026-02-28');
    expect(next.done).toBe(false);
    expect(next.nextCreated).toBe(false);
    expect(next.subtasks[0].done).toBe(false);
  });
});

describe('habits', () => {
  it('allows one check-in per day and computes streaks from local dates', async () => {
    toggleHabit('h3', TODAY);
    toggleHabit('h3', '2026-12-23');
    toggleHabit('h3', '2026-12-22');
    await flush();
    const h = getWorkspace().habits.find((x) => x.id === 'h3')!;
    expect(h.days).toHaveLength(3);
    expect(currentStreak(h, TODAY)).toBe(3);
    expect(bestStreak(h)).toBe(3);
    expect(weekCount(h, TODAY)).toBe(3);
    toggleHabit('h3', '2026-12-23'); // uncheck the middle day
    await flush();
    const h2 = getWorkspace().habits.find((x) => x.id === 'h3')!;
    expect(currentStreak(h2, TODAY)).toBe(1);
    expect(bestStreak(h2)).toBe(1);
  });
});

describe('clear sample content', () => {
  it('removes only built-in records', async () => {
    await update((w) => {
      w.notes.push({ id: 'mine', title: 'Mine', body: '', folder: 'Inbox', tags: '', date: TODAY, pinned: false, links: [], files: [], versions: [] });
    });
    await clearSamples();
    expect(getWorkspace().notes.map((n) => n.id)).toEqual(['mine']);
    expect(getWorkspace().tasks).toHaveLength(0);
  });
});

describe('scale', () => {
  it('handles 5,000 notes: one edit writes one row and stays fast', async () => {
    const big = sampleWorkspace(TODAY);
    for (let i = 0; i < 5000; i++) {
      big.notes.push({ id: 'g' + i, title: 'Generated note ' + i, body: '<p>Body ' + i + ' with some words to search</p>', folder: i % 2 ? 'Work' : 'Personal', tags: 'gen', date: TODAY, pinned: false, links: [], files: [], versions: [] });
    }
    const inner = memoryRepository(big as unknown as Record<string, unknown>);
    const writes: number[] = [];
    const repo: Repository = { ...inner, apply: (c) => (writes.push(c.length), inner.apply(c)) };
    await initStore(repo, TODAY);
    writes.length = 0;
    const t0 = Date.now();
    await update((w) => {
      w.notes.find((n) => n.id === 'g2500')!.title = 'Edited';
    });
    const ms = Date.now() - t0;
    expect(writes).toEqual([1]);
    expect(ms).toBeLessThan(1000);
  });
});

describe('sanitize on load', () => {
  it('cleans legacy HTML stored by the prototype, and sanitizing is idempotent', async () => {
    const legacy = sampleWorkspace(TODAY) as unknown as Record<string, unknown>;
    (legacy.notes as { body: string }[])[0].body = 'Chapter 3 <script>alert(1)</script><b onclick="x">bold</b>';
    const repo = memoryRepository(legacy);
    await initStore(repo, TODAY);
    expect(getWorkspace().notes[0].body).toBe('Chapter 3 <b>bold</b>');
    expect((repo.data()!.notes as { body: string }[])[0].body).toBe('Chapter 3 <b>bold</b>');
    const writes: number[] = [];
    await initStore({ ...repo, apply: (c) => (writes.push(c.length), repo.apply(c)) }, TODAY);
    expect(writes).toEqual([]); // second load changes nothing
  });
});
