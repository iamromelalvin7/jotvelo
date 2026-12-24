import { update } from '@/storage/store';

import { addDays, addMonthClamped, todayLocal } from './dates';
import { SAMPLE_IDS } from './sample';
import type { ID, LocalDate } from './types';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Toggle completion. Completing a repeating task creates exactly one successor (prototype l.236). */
export function toggleTask(id: ID) {
  update((w) => {
    const t = w.tasks.find((x) => x.id === id);
    if (!t) return;
    const completing = !t.done;
    t.done = completing;
    t.status = completing ? 'Done' : 'To do';
    if (completing && t.date && t.repeat && t.repeat !== 'Never' && !t.nextCreated) {
      const next =
        t.repeat === 'Daily' ? addDays(t.date, 1) : t.repeat === 'Weekly' ? addDays(t.date, 7) : addMonthClamped(t.date, 1);
      t.nextCreated = true;
      w.tasks.push({
        ...t,
        id: uid(),
        date: next,
        done: false,
        status: 'To do',
        nextCreated: false,
        subtasks: t.subtasks.map((s) => ({ ...s, done: false })),
      });
    }
  });
}

/** One check-in per habit per local date. */
export function toggleHabit(id: ID, date: LocalDate = todayLocal()) {
  update((w) => {
    const h = w.habits.find((x) => x.id === id);
    if (!h) return;
    h.days = h.days.includes(date) ? h.days.filter((d) => d !== date) : [...h.days, date];
  });
}

export function setMood(date: LocalDate, mood: number) {
  update((w) => {
    w.moods[date] = mood;
  });
}

/** Remove only the built-in sample records; anything the user created stays. */
export function clearSamples() {
  return update((w) => {
    for (const k of ['notes', 'journal', 'tasks', 'habits', 'goals'] as const) {
      (w[k] as { id: string }[]) = (w[k] as { id: string }[]).filter((x) => !SAMPLE_IDS.has(x.id));
    }
    w.recentOpened = w.recentOpened.filter((id) => !SAMPLE_IDS.has(id));
  });
}
