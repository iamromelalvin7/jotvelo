import { groupHits, recentNotes, searchWorkspace } from '@/domain/search';
import { sampleWorkspace } from '@/domain/sample';

const w = sampleWorkspace('2026-12-24');

describe('global search', () => {
  it('requires every word, searches all record types, ranks title matches first', () => {
    expect(searchWorkspace(w, '')).toEqual([]);
    expect(searchWorkspace(w, 'business ideas')[0]).toMatchObject({ kind: 'note', id: 'n2' });
    const kinds = new Set(searchWorkspace(w, 'read').map((h) => h.kind));
    expect(kinds.has('habit')).toBe(true);
    expect(kinds.has('task')).toBe(true);
    expect(searchWorkspace(w, 'zzzz nothing')).toEqual([]);
  });

  it('never searches locked entries', () => {
    const v = { ...w, vaultConfig: { salt: 'c2FsdA==', iv: 'aXY=', data: 'c2VjcmV0' } };
    expect(searchWorkspace(v, 'c2VjcmV0')).toEqual([]);
  });
});

describe('search presentation', () => {
  it('groups by type in a fixed order, caps at 40 and skips trashed notes', () => {
    const groups = groupHits(searchWorkspace(w, 'read'));
    expect(groups.map((g) => g.label)).toEqual(expect.arrayContaining(['Tasks', 'Habits']));
    const order = groups.map((g) => g.label);
    expect(order.indexOf('Tasks')).toBeLessThan(order.indexOf('Habits'));
    const many = { ...w, notes: Array.from({ length: 100 }, (_, i) => ({ ...w.notes[0], id: 'x' + i, title: 'match ' + i })) };
    expect(searchWorkspace(many, 'match')).toHaveLength(40);
    const trashed = { ...w, notes: w.notes.map((n) => ({ ...n, deletedAt: '2026-12-24' })) };
    expect(searchWorkspace(trashed, 'business').filter((h) => h.kind === 'note')).toEqual([]);
  });

  it('suggests recent live notes when the query is empty', () => {
    const r = recentNotes(w);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((n) => !n.archived && !n.deletedAt)).toBe(true);
  });
});
