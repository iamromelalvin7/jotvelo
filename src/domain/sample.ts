import { addDays } from './dates';
import type { Workspace } from './types';

/** IDs of built-in sample records; "Clear sample content" removes only these. */
export const SAMPLE_IDS = new Set(['n1', 'n2', 'n3', 'j1', 't1', 't2', 't3', 'h1', 'h2', 'h3', 'g1', 'g2']);

/** The prototype's `initial` workspace (l.371), with dates relative to today. */
export function sampleWorkspace(today: string): Workspace {
  const d = (n: number) => addDays(today, n);
  return {
    name: '',
    theme: 'system',
    notes: [
      { id: 'n1', title: 'A little life reset', body: 'Make space for what matters.<br>Read more, move more, and be intentional with my time.', folder: 'Personal', tags: 'ideas', date: today, pinned: true, links: [], files: [], versions: [] },
      { id: 'n2', title: 'Business ideas', body: 'Explore new ways to build meaningful products. Research opportunities and make a simple plan.', folder: 'Work', tags: 'ideas', date: d(-1), pinned: false, links: [], files: [], versions: [] },
      { id: 'n3', title: 'Things I want to learn', body: 'Writing, design, and a new language.<br>Start small and stay curious.', folder: 'Personal', tags: 'learning', date: d(-2), pinned: false, links: [], files: [], versions: [] },
    ],
    journal: [{ id: 'j1', title: 'Small wins', body: 'I made time to slow down and think about what I want to build next. Grateful for a fresh start.', date: d(-1), mood: 3 }],
    tasks: [
      { id: 't1', title: 'Plan the week ahead', date: today, priority: 'High', done: false, status: 'To do', subtasks: [] },
      { id: 't2', title: 'Read for 20 minutes', date: today, priority: 'Normal', done: true, status: 'Done', subtasks: [] },
      { id: 't3', title: 'Write a journal entry', date: today, priority: 'Normal', done: false, status: 'To do', subtasks: [] },
    ],
    habits: [
      { id: 'h1', title: 'Read 10 pages', icon: 'book', days: [d(-1), today] },
      { id: 'h2', title: 'Drink enough water', icon: 'drop', days: [d(-1)] },
      { id: 'h3', title: 'Daily reflection', icon: 'pencil', days: [] },
    ],
    goals: [
      { id: 'g1', title: 'Read 12 books this year', desc: 'Make reading a daily practice.', progress: 25, date: today, milestones: [] },
      { id: 'g2', title: 'Build a better routine', desc: 'Create a consistent morning routine.', progress: 40, date: today, milestones: [] },
    ],
    projects: [],
    databases: [],
    folders: ['Personal', 'Work', 'Inbox'],
    moods: {},
    trash: [],
    customTemplates: [],
    recentOpened: [],
    studyFolderRemoved: true,
    mobilePrefs: {
      onboarded: false,
      accent: 'Midnight',
      sections: ['recent', 'tasks', 'reflection', 'habits'],
      hidden: [],
      quick: ['note', 'journal', 'task', 'voice'],
      compact: false,
      tabletSplit: true,
      jotveloPalette: true,
    },
  };
}
