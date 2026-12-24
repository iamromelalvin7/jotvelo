import { plannedReminders } from '@/domain/reminders';
import { blankTask } from '@/domain/planner';
import type { Habit } from '@/domain/types';

const now = new Date('2026-12-24T10:00:00');

describe('reminder plan', () => {
  it('includes only future, timed, open tasks with reminders on', () => {
    const tasks = [
      blankTask({ id: 'a', title: 'later', date: '2026-12-24', time: '15:00', reminder: true }),
      blankTask({ id: 'b', title: 'past', date: '2026-12-24', time: '09:00', reminder: true }),
      blankTask({ id: 'c', title: 'no reminder', date: '2026-12-24', time: '15:00' }),
      blankTask({ id: 'd', title: 'done', date: '2026-12-24', time: '15:00', reminder: true, done: true, status: 'Done' }),
      blankTask({ id: 'e', title: 'no time', date: '2026-12-25', reminder: true }),
    ];
    expect(plannedReminders({ tasks, habits: [] }, now).map((r) => r.key)).toEqual(['task:a']);
  });

  it('schedules habits for the next 7 days, skipping days already checked in and past times', () => {
    const h: Habit = { id: 'h', title: 'Stretch', icon: 'leaf', days: ['2026-12-25'], time: '08:00' };
    const keys = plannedReminders({ tasks: [], habits: [h] }, now).map((r) => r.key);
    expect(keys).not.toContain('habit:h:2026-12-24'); // 08:00 already passed
    expect(keys).not.toContain('habit:h:2026-12-25'); // already checked in
    expect(keys).toContain('habit:h:2026-12-26');
    expect(keys).toHaveLength(5);
  });

  it('caps the plan at 60 (iOS pending-notification limit)', () => {
    const tasks = Array.from({ length: 80 }, (_, i) => blankTask({ title: 't' + i, date: '2026-12-30', time: '10:00', reminder: true }));
    expect(plannedReminders({ tasks, habits: [] }, now)).toHaveLength(60);
  });
});
