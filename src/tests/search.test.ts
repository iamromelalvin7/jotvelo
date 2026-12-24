import { searchWorkspace } from '@/domain/search';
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
