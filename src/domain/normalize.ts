import { sanitizeHtml } from '@/security/sanitize';

import { normalizeDatabase } from './databases';

import { todayLocal } from './dates';
import { iconForEmoji } from './habits';
import { sampleWorkspace } from './sample';
import type { HomeSection, Prefs, QuickAction, Workspace } from './types';

/**
 * Bring any saved/imported workspace up to the current shape without losing data.
 * Ports the prototype's upgrade (l.122), normalizeMobileState (l.315),
 * migrateStudyFolder (l.372) and migrateLegacyBoards (l.448). Unknown properties are kept.
 */

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const escHtml = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const SECTIONS: HomeSection[] = ['recent', 'tasks', 'reflection', 'habits'];
const QUICK: QuickAction[] = ['note', 'journal', 'task', 'voice', 'daily', 'inbox', 'habit'];
const ACCENTS = ['Midnight', 'Forest', 'Ocean', 'Plum', 'Clay'];

export function migrateStudyFolder(w: Workspace) {
  if (w.studyFolderRemoved) return false;
  w.folders = w.folders.filter((f) => f !== 'Study');
  if (w.notes.some((n) => n.folder === 'Study') && !w.folders.includes('Personal')) w.folders.push('Personal');
  for (const n of w.notes) if (n.folder === 'Study') n.folder = 'Personal';
  w.studyFolderRemoved = true;
  return true;
}

type LegacyBoard = { id?: string; title?: string; nodes?: { id: string; title?: string; note?: string }[]; edges?: unknown[] };

/** Old idea boards become ordinary notes (ideas + connections); the raw boards are kept in legacyBoards. */
export function migrateLegacyBoards(w: Workspace, today = todayLocal()) {
  const boards = arr<LegacyBoard>(w.boards);
  if (!boards.length) return;
  const legacy = arr<LegacyBoard>(w.legacyBoards);
  const seen = new Set(legacy.map((b) => b.id));
  for (const b of boards) {
    if (!b || seen.has(b.id)) continue;
    const nodes = arr<{ id: string; title?: string; note?: string }>(b.nodes);
    const edges = arr<unknown>(b.edges);
    let body =
      '<p>Recovered from a previous Jotvelo idea board.</p><h2>Ideas</h2><ul>' +
      nodes.map((n) => '<li>' + escHtml(n.title || 'Untitled idea') + '</li>').join('') +
      '</ul>';
    if (edges.length) {
      const name = (id: unknown) => escHtml(nodes.find((n) => n.id === id)?.title || 'Idea');
      body += '<h2>Connections</h2><ul>' + edges.map((e) => (Array.isArray(e) ? '<li>' + name(e[0]) + ' — ' + name(e[1]) + '</li>' : '')).join('') + '</ul>';
    }
    const links = [...new Set(nodes.map((n) => n.note).filter((id): id is string => !!id && w.notes.some((x) => x.id === id)))];
    w.notes.unshift({
      id: uid(),
      title: b.title || 'Recovered ideas',
      body,
      folder: w.folders.includes('Personal') ? 'Personal' : w.folders[0] || 'Inbox',
      tags: 'ideas',
      date: today,
      pinned: false,
      links,
      versions: [],
      files: [],
    });
    legacy.push(b);
    seen.add(b.id);
  }
  w.legacyBoards = legacy;
  w.boards = [];
}

function normalizePrefs(old: unknown): Prefs {
  const defaults = sampleWorkspace('2000-01-01').mobilePrefs;
  const o = old && typeof old === 'object' ? (old as Partial<Prefs>) : {};
  const p: Prefs = { ...defaults, ...o };
  p.sections = arr<HomeSection>(o.sections).filter((x) => SECTIONS.includes(x));
  if (!Array.isArray(o.sections)) p.sections = [...defaults.sections];
  p.quick = [...new Set(arr<QuickAction>(o.quick).filter((x) => QUICK.includes(x)))].slice(0, 4);
  if (!p.quick.length) p.quick = [...defaults.quick];
  // The prototype cleared this on every load; the spec (§9.B) requires preferences to survive a refresh.
  p.hidden = [...new Set(arr<HomeSection>(o.hidden).filter((x) => SECTIONS.includes(x)))];
  if (!o.jotveloPalette) {
    p.accent = 'Midnight';
    p.jotveloPalette = true;
  }
  if (!ACCENTS.includes(p.accent)) p.accent = 'Midnight';
  return p;
}

/** Fill in every required field with safe defaults. Mutates and returns `input`. */
export function normalizeWorkspace(input: Record<string, unknown>, today = todayLocal()): Workspace {
  const w = input as Workspace;
  w.name = typeof w.name === 'string' ? w.name : '';
  for (const k of ['notes', 'journal', 'tasks', 'habits', 'goals', 'projects', 'trash', 'customTemplates'] as const) {
    (w as Record<string, unknown>)[k] = arr(w[k]);
  }
  w.databases = arr(w.databases)
    .map(normalizeDatabase)
    .filter((d): d is NonNullable<typeof d> => !!d);
  w.folders = arr<string>(w.folders).filter((f) => typeof f === 'string' && f.trim());
  if (!w.folders.length) w.folders = ['Personal', 'Work', 'Inbox'];
  w.moods = w.moods && typeof w.moods === 'object' && !Array.isArray(w.moods) ? w.moods : {};

  for (const n of [...w.notes, ...w.trash]) {
    n.links = arr(n.links);
    n.versions = arr(n.versions);
    n.files = arr(n.files);
    n.tags = typeof n.tags === 'string' ? n.tags : '';
    n.title = typeof n.title === 'string' ? n.title : '';
    n.body = typeof n.body === 'string' ? n.body : '';
    n.pinned = !!n.pinned;
  }
  for (const t of w.tasks) {
    t.subtasks = arr(t.subtasks);
    t.status = t.done ? 'Done' : t.status || 'To do';
    t.priority = t.priority || 'Normal';
    t.date = t.date || '';
  }
  for (const g of w.goals) g.milestones = arr(g.milestones);
  // Every body is re-sanitized on load/import, so legacy or tampered HTML can never render unsafely.
  for (const n of [...w.notes, ...w.trash]) {
    n.body = sanitizeHtml(n.body);
    for (const v of n.versions) v.body = sanitizeHtml(v.body);
  }
  for (const j of w.journal) j.body = sanitizeHtml(typeof j.body === 'string' ? j.body : '');
  for (const t of w.customTemplates) t.body = sanitizeHtml(t.body);
  for (const h of w.habits) {
    h.days = [...new Set(arr<string>(h.days))];
    if (typeof h.icon !== 'string' || !h.icon) h.icon = iconForEmoji(h.emoji);
  }

  migrateStudyFolder(w);
  migrateLegacyBoards(w, today);

  w.mobilePrefs = normalizePrefs(w.mobilePrefs);
  if (!['system', 'light', 'dark'].includes(w.theme)) w.theme = 'system';
  w.recentOpened = arr<string>(w.recentOpened)
    .filter((id) => w.notes.some((n) => n.id === id))
    .slice(0, 30);
  delete w.pro;
  return w;
}
