import { addDays, toLocalDate } from './dates';
import type { Workspace } from './types';

export type PlannedReminder = { key: string; title: string; body: string; at: Date };

const MAX = 60; // iOS keeps at most 64 pending local notifications per app

/**
 * Every reminder that should be pending right now: timed tasks with Remind me on (not done, in
 * the future), and habits with a time for each of the next 7 days they are not yet checked in.
 */
export function plannedReminders(w: Pick<Workspace, 'tasks' | 'habits'>, now = new Date()): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const t of w.tasks) {
    if (!t.reminder || t.done || !t.date || !t.time) continue;
    const at = new Date(`${t.date}T${t.time}:00`);
    if (at > now) out.push({ key: `task:${t.id}`, title: t.title, body: t.desc?.trim() || 'Task reminder', at });
  }
  const today = toLocalDate(now);
  for (const h of w.habits) {
    if (!h.time || !/^\d{2}:\d{2}$/.test(h.time)) continue;
    for (let i = 0; i < 7; i++) {
      const date = addDays(today, i);
      if (h.days.includes(date)) continue;
      const at = new Date(`${date}T${h.time}:00`);
      if (at > now) out.push({ key: `habit:${h.id}:${date}`, title: h.title, body: 'Time for your habit', at });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX);
}
