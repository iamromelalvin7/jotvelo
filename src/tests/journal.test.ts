import { monthGrid, shiftMonth, weekDays, weekStart } from '@/domain/calendar';
import { blankEntry, deleteEntry, journalGroups, journalStats, onThisDay, saveEntry, sortedEntries } from '@/domain/journal';
import { memoryRepository } from '@/storage/diff';
import { flush, getWorkspace, initStore } from '@/storage/store';

const TODAY = '2026-12-24';
beforeEach(async () => {
  await initStore(memoryRepository(), TODAY);
});

describe('calendar', () => {
  it('builds a Monday-first 6-week grid', () => {
    const g = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(g).toHaveLength(42);
    expect(g[0].date).toBe('2026-11-30');
    expect(g[1]).toEqual({ date: '2026-12-01', day: 1, inMonth: true });
    expect(g.filter((d) => d.inMonth)).toHaveLength(31);
  });
  it('finds week starts and wraps months across years', () => {
    expect(weekStart('2026-12-24')).toBe('2026-12-21');
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    expect(weekDays('2027-01-01')[0]).toBe('2026-12-28');
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe('journal', () => {
  it('never creates an empty entry; saves with mood, group and sanitized body', async () => {
    expect(saveEntry(blankEntry())).toBe(false);
    const e = blankEntry({ title: 'Evening', body: '<p>Calm <script>x</script></p>', mood: 4, group: ' Travel ', date: '2026-12-20' });
    expect(saveEntry(e)).toBe(true);
    await flush();
    const saved = getWorkspace().journal.find((x) => x.id === e.id)!;
    expect(saved.body).toBe('<p>Calm </p>');
    expect(saved.group).toBe('Travel');
    expect(getWorkspace().moods['2026-12-20']).toBe(4);
    expect(journalGroups(getWorkspace())).toContain('Travel');
    expect(journalGroups({ journal: [] })).toEqual(['Personal', 'Work', 'Gratitude', 'Morning', 'Evening', 'Future']);
    expect(sortedEntries(getWorkspace(), 'Travel').map((x) => x.id)).toEqual([e.id]);
  });

  it('rejects invalid dates and deletes entries', async () => {
    expect(saveEntry(blankEntry({ title: 'x', date: '24/12/2026' }))).toBe(false);
    const e = blankEntry({ title: 'gone' });
    saveEntry(e);
    await deleteEntry(e.id);
    expect(getWorkspace().journal.some((x) => x.id === e.id)).toBe(false);
  });

  it('lists entries on this day in earlier years and counts this month', async () => {
    saveEntry(blankEntry({ title: 'Last year', date: '2025-12-24' }));
    saveEntry(blankEntry({ title: 'Today', date: TODAY }));
    await flush();
    expect(onThisDay(getWorkspace(), TODAY).map((e) => e.title)).toEqual(['Last year']);
    expect(journalStats(getWorkspace(), TODAY).thisMonth).toBeGreaterThanOrEqual(1);
  });

  it('orders newest first', async () => {
    saveEntry(blankEntry({ title: 'old', date: '2020-01-01' }));
    await flush();
    const list = sortedEntries(getWorkspace());
    expect(list.at(-1)!.title).toBe('old');
  });
});
