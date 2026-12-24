import { plain } from './text';
import type { Workspace } from './types';

export type Hit = { kind: 'note' | 'journal' | 'task' | 'habit' | 'goal' | 'project'; id: string; title: string; snippet: string; date?: string };

function snippet(text: string, terms: string[]) {
  const t = text.replace(/\s+/g, ' ').trim();
  const i = Math.max(0, t.toLowerCase().indexOf(terms[0] ?? ''));
  const start = Math.max(0, i - 30);
  return (start ? '…' : '') + t.slice(start, start + 110) + (t.length > start + 110 ? '…' : '');
}

/** Search the whole workspace (never locked entries). Every word must match; titles rank first. */
export function searchWorkspace(w: Workspace, query: string, limit = 60): Hit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits: (Hit & { score: number })[] = [];
  const consider = (kind: Hit['kind'], id: string, title: string, body: string, date?: string) => {
    const hay = (title + ' ' + body).toLowerCase();
    if (!terms.every((t) => hay.includes(t))) return;
    const score = terms.filter((t) => title.toLowerCase().includes(t)).length * 10 + (date ? Number(date.replace(/-/g, '')) / 1e9 : 0);
    hits.push({ kind, id, title: title || 'Untitled', snippet: snippet(body || title, terms), date, score });
  };
  for (const n of w.notes) consider('note', n.id, n.title, plain(n.body) + ' ' + n.tags, n.date);
  for (const e of w.journal) consider('journal', e.id, e.title, plain(e.body), e.date);
  for (const t of w.tasks) consider('task', t.id, t.title, [t.desc, ...t.subtasks.map((s) => s.title)].filter(Boolean).join(' '), t.date || undefined);
  for (const h of w.habits) consider('habit', h.id, h.title, h.category ?? '');
  for (const g of w.goals) consider('goal', g.id, g.title, g.desc + ' ' + g.milestones.map((m) => m.title).join(' '));
  for (const p of w.projects) consider('project', p.id, p.title, p.desc);
  return hits.sort((a, b) => b.score - a.score).slice(0, limit).map(({ score: _s, ...h }) => h);
}
