import { toggleHabit } from '@/domain/actions';
import { blankHabit, deleteHabit, saveHabit } from '@/domain/habit-edit';
import { habitStats, heatmap } from '@/domain/habits';
import { memoryRepository } from '@/storage/diff';
import { flush, getWorkspace, initStore } from '@/storage/store';

const TODAY = '2026-12-24';
beforeEach(async () => {
  await initStore(memoryRepository(), TODAY);
});

describe('habit editor', () => {
  it('validates, clamps the weekly target and deletes', async () => {
    expect(saveHabit({ ...blankHabit(), title: '' })).toMatch(/name/);
    expect(saveHabit({ ...blankHabit(), title: 'x', time: '7am' })).toMatch(/time/);
    const h = { ...blankHabit(), title: 'Stretch', target: 12, icon: 'leaf' };
    expect(saveHabit(h)).toBeNull();
    await flush();
    expect(getWorkspace().habits.find((x) => x.id === h.id)!.target).toBe(7);
    await deleteHabit(h.id);
    expect(getWorkspace().habits.some((x) => x.id === h.id)).toBe(false);
  });
});

describe('heatmap and stats', () => {
  it('builds a 35-day map ending today and tallies stats', async () => {
    toggleHabit('h3', TODAY);
    toggleHabit('h3', '2026-11-20'); // the first day in the 35-day window
    await flush();
    const h = getWorkspace().habits.find((x) => x.id === 'h3')!;
    const map = heatmap(h, TODAY);
    expect(map).toHaveLength(35);
    expect(map[0]).toEqual({ date: '2026-11-20', done: true });
    expect(map.at(-1)).toEqual({ date: TODAY, done: true });
    const s = habitStats(getWorkspace().habits, TODAY);
    expect(s.total).toBe(3);
    expect(s.doneToday).toBeGreaterThanOrEqual(2);
    expect(s.best).toBeGreaterThanOrEqual(2);
  });
});
