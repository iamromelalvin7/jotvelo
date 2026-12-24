import type { HomeSection, Prefs, QuickAction } from './types';
import { update } from '@/storage/store';

/** Flip light/dark from whatever is showing now (prototype toggleTheme, l.340). */
export function toggleTheme(current: 'light' | 'dark') {
  update((w) => {
    w.theme = current === 'dark' ? 'light' : 'dark';
  });
}

export type Focus = 'notes' | 'journal' | 'planning' | 'habits';
export const FOCUS_LABELS: Record<Focus, string> = {
  notes: 'Taking notes',
  journal: 'Journaling',
  planning: 'Planning my life',
  habits: 'Building habits',
};
const FOCUS_SECTION: Record<Focus, HomeSection> = {
  notes: 'recent',
  journal: 'reflection',
  planning: 'tasks',
  habits: 'habits',
};
const FOCUS_QUICK: Record<Focus, QuickAction> = {
  notes: 'note',
  journal: 'journal',
  planning: 'task',
  habits: 'habit',
};
const DEFAULT_QUICK: QuickAction[] = ['note', 'journal', 'task', 'voice'];

/** Onboarding: chosen focuses move their Today sections to the top and fill shortcuts (1–4). */
export function prefsForFocus(p: Prefs, focus: Focus[]): Prefs {
  if (!focus.length) return { ...p, onboarded: true };
  const first = focus.map((f) => FOCUS_SECTION[f]);
  const sections = [...first, ...p.sections.filter((s) => !first.includes(s))];
  const quick = [...new Set([...focus.map((f) => FOCUS_QUICK[f]), ...DEFAULT_QUICK])].slice(0, 4);
  return {
    ...p,
    sections,
    quick,
    hidden: p.hidden.filter((h) => !first.includes(h as HomeSection)),
    onboarded: true,
  };
}

export const applyFocus = (focus: Focus[]) =>
  update((w) => {
    w.mobilePrefs = prefsForFocus(w.mobilePrefs, focus);
  });
