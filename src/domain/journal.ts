import { sanitizeHtml } from '@/security/sanitize';
import { getWorkspace, update } from '@/storage/store';

import { todayLocal } from './dates';
import { uid } from './normalize';
import { plain } from './text';
import type { Entry, ID, LocalDate, Workspace } from './types';

export const MOODS = ['Low', 'Meh', 'Okay', 'Good', 'Great'] as const;

export function blankEntry(partial: Partial<Entry> = {}): Entry {
  const clean = Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined)) as Partial<Entry>;
  return { id: uid(), title: '', body: '', date: todayLocal(), mood: getWorkspace().moods[clean.date ?? todayLocal()] ?? 2, ...clean };
}

/** Save an entry. An untouched new entry is never created. The entry's mood also sets that day's mood. */
export function saveEntry(e: Entry) {
  const r: Entry = { ...e, title: e.title.trim(), body: sanitizeHtml(e.body), group: e.group?.trim() || undefined };
  const exists = getWorkspace().journal.some((x) => x.id === r.id);
  if (!exists && !r.title && !plain(r.body).trim() && !/<img|<input|<table/i.test(r.body)) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return false;
  update((w) => {
    const i = w.journal.findIndex((x) => x.id === r.id);
    if (i >= 0) w.journal[i] = r;
    else w.journal.unshift(r);
    w.moods[r.date] = r.mood;
  });
  return true;
}

export const deleteEntry = (id: ID) =>
  update((w) => {
    w.journal = w.journal.filter((x) => x.id !== id);
  });

export const sortedEntries = (w: Workspace, group = 'All') =>
  w.journal.filter((e) => group === 'All' || e.group === group).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

export const DEFAULT_GROUPS = ['Personal', 'Work', 'Gratitude', 'Morning', 'Evening', 'Future'];

/** The six default groups, then any other group used by an entry (e.g. migrated ones). */
export const journalGroups = (w: Pick<Workspace, 'journal'>) => [...new Set([...DEFAULT_GROUPS, ...w.journal.map((e) => e.group).filter((g): g is string => !!g)])];

/** Entries written on the same month and day in earlier years. */
export const onThisDay = (w: Workspace, today: LocalDate = todayLocal()) =>
  w.journal.filter((e) => e.date.slice(5) === today.slice(5) && e.date.slice(0, 4) < today.slice(0, 4)).sort((a, b) => b.date.localeCompare(a.date));

export function journalStats(w: Workspace, today: LocalDate = todayLocal()) {
  return { total: w.journal.length, thisMonth: w.journal.filter((e) => e.date.slice(0, 7) === today.slice(0, 7)).length };
}

export const entriesOn = (w: Workspace, date: LocalDate) => w.journal.filter((e) => e.date === date);
