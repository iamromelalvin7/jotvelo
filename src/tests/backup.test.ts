import { normalizeWorkspace } from '@/domain/normalize';
import { BackupError, exportWorkspace, parseBackup } from '@/domain/backup';
import { sampleWorkspace } from '@/domain/sample';
import { memoryRepository } from '@/storage/diff';
import { getWorkspace, initStore, replaceWorkspace, update } from '@/storage/store';

const TODAY = '2026-12-24';

describe('backup', () => {
  it('round-trips a workspace including encrypted vault ciphertext', () => {
    const w = sampleWorkspace(TODAY);
    w.vaultConfig = { salt: 'c2FsdA==', iv: 'aXY=', data: 'Y2lwaGVy' };
    w.name = 'Kofi';
    const restored = parseBackup(exportWorkspace(w), TODAY);
    expect(restored.name).toBe('Kofi');
    expect(restored.vaultConfig).toEqual(w.vaultConfig);
    expect(restored.notes).toHaveLength(3);
  });

  it('rejects malformed files without touching anything', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('[]')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ notes: [] }))).toThrow(/missing/);
    const dup = sampleWorkspace(TODAY);
    dup.notes.push({ ...dup.notes[0] });
    expect(() => parseBackup(JSON.stringify(dup))).toThrow(/Duplicate/);
    const badDate = sampleWorkspace(TODAY) as unknown as { journal: { date: string }[] };
    badDate.journal[0].date = '24/12/2026';
    expect(() => parseBackup(JSON.stringify(badDate))).toThrow(/date/);
    const badVault = { ...sampleWorkspace(TODAY), vaultConfig: { salt: 1 } };
    expect(() => parseBackup(JSON.stringify(badVault))).toThrow(/locked/);
  });

  it('sanitizes imported note and journal HTML', () => {
    const w = sampleWorkspace(TODAY);
    w.notes[0].body = '<p onclick="x()">hi</p><script>steal()</script>';
    w.journal[0].body = '<img src=x onerror=alert(1)>ok';
    const r = parseBackup(JSON.stringify(w), TODAY);
    expect(r.notes[0].body).toBe('<p>hi</p>');
    expect(r.journal[0].body).toBe('ok');
  });

  it('accepts a prototype backup (Study folder, boards, old prefs) and migrates it', () => {
    const proto = {
      name: 'A', theme: 'weird', notes: [{ id: 'n9', title: 'Old', body: 'b', folder: 'Study', tags: '', date: TODAY, pinned: false }],
      journal: [], tasks: [{ id: 't9', title: 'x', date: TODAY, priority: 'High', done: true }], habits: [], goals: [], folders: ['Study', 'Inbox'], moods: {},
      mobilePrefs: { quick: ['note', 'bogus'], accent: 'Neon' }, pro: true,
    };
    const r = parseBackup(JSON.stringify(proto), TODAY);
    expect(r.notes[0].folder).toBe('Personal');
    expect(r.theme).toBe('system');
    expect(r.tasks[0].status).toBe('Done');
    expect(r.mobilePrefs.quick).toEqual(['note']);
    expect(r.mobilePrefs.accent).toBe('Midnight');
    expect(r.pro).toBeUndefined();
  });

  it('keeps a recoverable snapshot before replacing the workspace', async () => {
    const repo = memoryRepository();
    const snaps: string[] = [];
    await initStore({ ...repo, snapshot: async (_l, json) => void snaps.push(json) }, TODAY);
    await update((w) => {
      w.name = 'Before';
    });
    await replaceWorkspace(parseBackup(JSON.stringify({ ...sampleWorkspace(TODAY), name: 'After' }), TODAY));
    expect(getWorkspace().name).toBe('After');
    expect(JSON.parse(snaps[0]).name).toBe('Before');
  });
});

describe('habit icons', () => {
  it('maps prototype habit emoji to SVG icon keys', () => {
    const w = sampleWorkspace(TODAY) as unknown as { habits: Record<string, unknown>[] };
    w.habits = [
      { id: 'a', title: 'Stretch', emoji: '🧘', days: [] },
      { id: 'b', title: 'Water', emoji: '💧', days: [] },
      { id: 'c', title: 'Odd', emoji: '🦄', days: [] },
      { id: 'd', title: 'Kept', icon: 'music', days: [] },
    ];
    const r = parseBackup(JSON.stringify(w), TODAY);
    expect(r.habits.map((h) => h.icon)).toEqual(['leaf', 'drop', 'sparkle', 'music']);
  });
});

describe('preferences survive a reload', () => {
  it('keeps hidden Today sections (valid ones only)', () => {
    const w = normalizeWorkspace({ mobilePrefs: { hidden: ['habits', 'bogus', 'habits'], jotveloPalette: true, accent: 'Ocean' } }, '2026-12-24');
    expect(w.mobilePrefs.hidden).toEqual(['habits']);
    expect(w.mobilePrefs.accent).toBe('Ocean');
  });
});
