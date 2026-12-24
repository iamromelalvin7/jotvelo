import { getWorkspace, update } from '@/storage/store';

import { addDays, todayLocal } from './dates';
import { uid } from './normalize';
import type { Goal, ID, LocalDate, Priority, Project, Repeat, Task, TaskStatus, Workspace } from './types';

export const REPEATS: Repeat[] = ['Never', 'Daily', 'Weekly', 'Monthly'];
export const PRIORITIES: Priority[] = ['Low', 'Normal', 'High'];
export const STATUSES: TaskStatus[] = ['To do', 'In progress', 'Done'];
export const PROJECT_STATUSES = ['Planning', 'Active', 'On hold', 'Done'];
export const GOAL_CATEGORIES = ['Personal', 'Health', 'Work', 'Learning', 'Finance', 'Other'];

export function blankTask(partial: Partial<Task> = {}): Task {
  const clean = Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined)) as Partial<Task>;
  return { id: uid(), title: '', desc: '', date: todayLocal(), time: '', duration: 30, repeat: 'Never', priority: 'Normal', status: 'To do', done: false, reminder: false, subtasks: [], ...clean };
}

/** Validates and saves a task. Status and done stay in sync. Returns an error message or null. */
export function saveTask(t: Task): string | null {
  const title = t.title.trim();
  if (!title) return 'Enter a task title.';
  if (t.date && !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) return 'Choose a valid date.';
  if (t.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)) return 'Enter a time like 09:30.';
  const duration = Math.min(1440, Math.max(5, Math.round(Number(t.duration) || 30)));
  const done = t.status === 'Done' ? true : t.status ? false : t.done;
  const r: Task = { ...t, title, duration, done, status: done ? 'Done' : t.status === 'Done' ? 'To do' : t.status || 'To do', subtasks: t.subtasks.filter((s) => s.title.trim()) };
  update((w) => {
    const i = w.tasks.findIndex((x) => x.id === r.id);
    if (i >= 0) w.tasks[i] = r;
    else w.tasks.unshift(r);
  });
  return null;
}

export const deleteTask = (id: ID) =>
  update((w) => {
    w.tasks = w.tasks.filter((x) => x.id !== id);
  });

export const rescheduleTask = (id: ID, date: LocalDate | '') =>
  update((w) => {
    const t = w.tasks.find((x) => x.id === id);
    if (t) t.date = date;
  });

const byTime = (a: Task, b: Task) => Number(a.done) - Number(b.done) || (a.time || '99').localeCompare(b.time || '99') || PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority);

export function taskBuckets(w: Pick<Workspace, 'tasks'>, today: LocalDate = todayLocal()) {
  const open = w.tasks.filter((t) => !t.done);
  return {
    overdue: open.filter((t) => t.date && t.date < today).sort((a, b) => a.date.localeCompare(b.date)),
    unscheduled: open.filter((t) => !t.date),
    upcoming: open.filter((t) => t.date > today && t.date <= addDays(today, 14)).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b)),
  };
}

export const tasksOn = (w: Pick<Workspace, 'tasks'>, date: LocalDate) => w.tasks.filter((t) => t.date === date).sort(byTime);

/** Completed / scheduled for each of the last 7 days (oldest first). */
export function weekSummary(w: Pick<Workspace, 'tasks'>, today: LocalDate = todayLocal()) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const ts = w.tasks.filter((t) => t.date === date);
    return { date, total: ts.length, done: ts.filter((t) => t.done).length };
  });
}

/** Tasks per month for a year (Year view). */
export const yearCounts = (w: Pick<Workspace, 'tasks'>, year: number) =>
  Array.from({ length: 12 }, (_, m) => w.tasks.filter((t) => t.date.startsWith(`${year}-${String(m + 1).padStart(2, '0')}`)).length);

// ---------- calendar export (.ics) ----------
const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (line: string) => (line.length <= 74 ? line : line.match(/.{1,73}/g)!.join('\r\n '));

export function tasksToIcs(tasks: Task[], now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const rrule: Partial<Record<Repeat, string>> = { Daily: 'FREQ=DAILY', Weekly: 'FREQ=WEEKLY', Monthly: 'FREQ=MONTHLY' };
  const events = tasks
    .filter((t) => t.date)
    .map((t) => {
      const d = t.date.replace(/-/g, '');
      const lines = ['BEGIN:VEVENT', `UID:${t.id}@jotvelo`, `DTSTAMP:${stamp}`];
      if (t.time) {
        const start = new Date(`${t.date}T${t.time}:00`);
        const end = new Date(start.getTime() + (t.duration || 30) * 60000);
        const local = (x: Date) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}T${String(x.getHours()).padStart(2, '0')}${String(x.getMinutes()).padStart(2, '0')}00`;
        lines.push(`DTSTART:${local(start)}`, `DTEND:${local(end)}`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(t.date, 1).replace(/-/g, '')}`);
      }
      lines.push(`SUMMARY:${icsEscape(t.title)}`);
      if (t.desc) lines.push(`DESCRIPTION:${icsEscape(t.desc)}`);
      if (t.repeat && rrule[t.repeat]) lines.push(`RRULE:${rrule[t.repeat]}`);
      lines.push(`STATUS:${t.done ? 'COMPLETED' : 'CONFIRMED'}`, 'END:VEVENT');
      return lines.map(fold).join('\r\n');
    });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jotvelo//Planner//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}

// ---------- projects ----------
export function blankProject(): Project {
  return { id: uid(), title: '', desc: '', deadline: '', status: 'Active', color: 'Midnight', date: todayLocal() };
}

export function saveProject(p: Project) {
  if (!p.title.trim()) return 'Enter a project name.';
  const r = { ...p, title: p.title.trim() };
  update((w) => {
    const i = w.projects.findIndex((x) => x.id === r.id);
    if (i >= 0) w.projects[i] = r;
    else w.projects.unshift(r);
  });
  return null;
}

/** Deleting a project keeps its notes and tasks, only clearing the link. */
export const deleteProject = (id: ID) =>
  update((w) => {
    w.projects = w.projects.filter((p) => p.id !== id);
    for (const t of w.tasks) if (t.project === id) t.project = undefined;
    for (const n of w.notes) if (n.project === id) n.project = undefined;
  });

export function projectProgress(w: Pick<Workspace, 'tasks' | 'notes'>, id: ID) {
  const tasks = w.tasks.filter((t) => t.project === id);
  const done = tasks.filter((t) => t.done).length;
  return { tasks, notes: w.notes.filter((n) => n.project === id && !n.archived), done, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

// ---------- goals ----------
export function blankGoal(): Goal {
  return { id: uid(), title: '', desc: '', date: todayLocal(), deadline: '', progress: 0, category: 'Personal', milestones: [] };
}

export function saveGoal(g: Goal) {
  if (!g.title.trim()) return 'Enter a goal.';
  const r: Goal = { ...g, title: g.title.trim(), progress: Math.min(100, Math.max(0, Math.round(g.progress || 0))), milestones: g.milestones.filter((m) => m.title.trim()) };
  update((w) => {
    const i = w.goals.findIndex((x) => x.id === r.id);
    if (i >= 0) w.goals[i] = r;
    else w.goals.unshift(r);
  });
  return null;
}

export const deleteGoal = (id: ID) =>
  update((w) => {
    w.goals = w.goals.filter((g) => g.id !== id);
    for (const t of w.tasks) if (t.goal === id) t.goal = undefined;
  });

/** Progress from milestones + linked tasks when there are any; otherwise the manual value. */
export function goalProgress(w: Pick<Workspace, 'tasks'>, g: Goal) {
  const linked = w.tasks.filter((t) => t.goal === g.id);
  const items = g.milestones.length + linked.length;
  if (!items) return { percent: g.progress, computed: false, linked };
  const done = g.milestones.filter((m) => m.done).length + linked.filter((t) => t.done).length;
  return { percent: Math.round((done / items) * 100), computed: true, linked };
}

export const toggleMilestone = (goalId: ID, index: number) =>
  update((w) => {
    const m = w.goals.find((g) => g.id === goalId)?.milestones[index];
    if (m) m.done = !m.done;
  });

export const getTask = (id: ID) => getWorkspace().tasks.find((t) => t.id === id);
