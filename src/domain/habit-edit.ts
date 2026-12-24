import { update } from '@/storage/store';

import { uid } from './normalize';
import type { Habit, ID } from './types';

export const blankHabit = (): Habit => ({ id: uid(), title: '', icon: 'sparkle', days: [], target: 7, category: 'Personal', time: '' });

export function saveHabit(h: Habit): string | null {
  const title = h.title.trim();
  if (!title) return 'Enter a habit name.';
  if (h.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(h.time)) return 'Enter a reminder time like 07:30.';
  const r: Habit = { ...h, title, target: Math.min(7, Math.max(1, Math.round(h.target || 7))) };
  update((w) => {
    const i = w.habits.findIndex((x) => x.id === r.id);
    if (i >= 0) w.habits[i] = r;
    else w.habits.push(r);
  });
  return null;
}

export const deleteHabit = (id: ID) =>
  update((w) => {
    w.habits = w.habits.filter((h) => h.id !== id);
  });
