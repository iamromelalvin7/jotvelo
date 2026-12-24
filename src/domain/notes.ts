import { sanitizeHtml, isSafeWebUrl } from '@/security/sanitize';
import { getWorkspace, update } from '@/storage/store';

import { formatDate, todayLocal } from './dates';
import { uid } from './normalize';
import { plain } from './text';
import type { ID, Note, NoteColor, Workspace } from './types';

/** Note operations — behaviour ported from the prototype's final definitions. */

export const RESERVED_FILTERS = ['All', 'Pinned', 'Archive', 'Trash'];
export const PROTECTED_FOLDERS = ['Inbox', 'Personal'];
export const NOTE_PAGE_SIZE = 48;
export const MAX_VERSIONS = 15;
export const NOTE_COLORS: NoteColor[] = ['plain', 'sage', 'sand', 'rose', 'blue'];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function blankNote(w: Workspace, partial: Partial<Note> = {}): Note {
  return {
    id: uid(),
    title: '',
    body: '',
    folder: w.folders.includes('Personal') ? 'Personal' : w.folders[0] || 'Inbox',
    tags: '',
    date: todayLocal(),
    pinned: false,
    links: [],
    files: [],
    versions: [],
    color: 'plain',
    // undefined fields in `partial` must not erase the defaults
    ...(Object.fromEntries(Object.entries(partial).filter(([, v]) => v !== undefined)) as Partial<Note>),
  };
}

export const tagList = (n: Pick<Note, 'tags'>) =>
  (n.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

export function allTags(w: Workspace) {
  return [...new Set(w.notes.filter((n) => !n.archived).flatMap(tagList))];
}

export type NoteSort = 'Recent' | 'Oldest' | 'Title';

/** Filter + search + sort, exactly like the prototype's notesPage (pinned first for Recent). */
export function filterNotes(w: Workspace, filter: string, query: string, sort: NoteSort): Note[] {
  const q = query.trim().toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);
  const list = w.notes.filter((n) => {
    if (filter === 'Archive') {
      if (!n.archived) return false;
    } else {
      if (n.archived) return false;
      if (filter === 'Pinned' && !n.pinned) return false;
      if (filter.startsWith('#') && !tagList(n).includes(filter.slice(1))) return false;
      if (!['All', 'Pinned'].includes(filter) && !filter.startsWith('#') && n.folder !== filter) return false;
    }
    if (!terms.length) return true;
    const hay = (n.title + ' ' + plain(n.body) + ' ' + n.tags).toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  return list.sort((a, b) => (sort === 'Title' ? a.title.localeCompare(b.title) : sort === 'Oldest' ? a.date.localeCompare(b.date) : Number(b.pinned) - Number(a.pinned) || (b.updated || b.date).localeCompare(a.updated || a.date)));
}

/**
 * Save an editor draft. Mirrors saveNoteDraft (l.198): an untouched new note is never created;
 * the first content change of an editing session snapshots the previous version (max 15).
 */
export function saveNote(draft: Note, opts: { explicit?: boolean; sessionVersioned?: boolean } = {}): { saved: boolean; versioned: boolean } {
  const w = getWorkspace();
  const existing = w.notes.find((n) => n.id === draft.id);
  const r: Note = {
    ...draft,
    title: draft.title.trim() || 'Untitled',
    body: sanitizeHtml(draft.body),
    updated: new Date().toISOString(),
  };
  const hasContent = r.title !== 'Untitled' || plain(r.body).trim() || r.files.length || /<img|<input|<table|<hr/i.test(r.body);
  if (!existing && !hasContent && !opts.explicit) return { saved: false, versioned: false };
  if (existing && JSON.stringify({ ...existing, updated: '' }) === JSON.stringify({ ...r, updated: '', versions: existing.versions })) {
    return { saved: false, versioned: false };
  }
  let versioned = false;
  update((x) => {
    const i = x.notes.findIndex((n) => n.id === r.id);
    if (i >= 0) {
      const prev = x.notes[i];
      if (!opts.sessionVersioned && (prev.body !== r.body || prev.title !== r.title)) {
        r.versions = [
          ...(prev.versions || []),
          {
            title: prev.title,
            body: prev.body,
            date: prev.updated || prev.date,
          },
        ].slice(-MAX_VERSIONS);
        versioned = true;
      } else r.versions = prev.versions || [];
      x.notes[i] = r;
    } else {
      r.versions = [];
      x.notes.unshift(r);
    }
  });
  return { saved: true, versioned };
}

export function markOpened(id: ID) {
  update((w) => {
    w.recentOpened = [id, ...w.recentOpened.filter((x) => x !== id)].slice(0, 30);
  });
}

export const pinNote = (id: ID) =>
  update((w) => {
    const n = w.notes.find((x) => x.id === id);
    if (n) n.pinned = !n.pinned;
  });

export const moveNote = (id: ID, folder: string) =>
  update((w) => {
    const n = w.notes.find((x) => x.id === id);
    if (n && w.folders.includes(folder)) n.folder = folder;
  });

export const archiveNote = (id: ID) =>
  update((w) => {
    const n = w.notes.find((x) => x.id === id);
    if (n) n.archived = !n.archived;
  });

export const trashNote = (id: ID) =>
  update((w) => {
    const n = w.notes.find((x) => x.id === id);
    if (!n) return;
    w.trash.unshift({ ...n, deletedAt: todayLocal() });
    w.notes = w.notes.filter((x) => x.id !== id);
    w.recentOpened = w.recentOpened.filter((x) => x !== id);
  });

export const restoreNote = (id: ID) =>
  update((w) => {
    const n = w.trash.find((x) => x.id === id);
    if (!n) return;
    const { deletedAt: _d, ...rest } = n;
    w.notes.unshift(rest);
    w.trash = w.trash.filter((x) => x.id !== id);
  });

export const purgeNote = (id: ID) =>
  update((w) => {
    w.trash = w.trash.filter((x) => x.id !== id);
  });

export function restoreVersion(id: ID, index: number) {
  return update((w) => {
    const n = w.notes.find((x) => x.id === id);
    const v = n?.versions[index];
    if (!n || !v) return;
    n.versions = [...n.versions, { title: n.title, body: n.body, date: n.updated || n.date }].slice(-MAX_VERSIONS);
    n.title = v.title;
    n.body = v.body;
    n.updated = new Date().toISOString();
  });
}

/** Folder name rules: unique, not reserved, not a #tag filter. Returns an error message or null. */
export function folderNameError(w: Workspace, name: string, current?: string) {
  const n = name.trim();
  if (!n) return 'Enter a folder name.';
  if (n !== current && w.folders.includes(n)) return 'That folder already exists.';
  if (RESERVED_FILTERS.includes(n) || n.startsWith('#')) return 'Choose a unique folder name.';
  return null;
}

export function addFolder(name: string) {
  const err = folderNameError(getWorkspace(), name);
  if (err) return err;
  update((w) => {
    w.folders.push(name.trim());
  });
  return null;
}

export function renameFolder(from: string, to: string) {
  if (PROTECTED_FOLDERS.includes(from)) return 'Default folders cannot be renamed.';
  const err = folderNameError(getWorkspace(), to, from);
  if (err) return err;
  const n = to.trim();
  update((w) => {
    w.folders = w.folders.map((f) => (f === from ? n : f));
    for (const x of [...w.notes, ...w.trash]) if (x.folder === from) x.folder = n;
  });
  return null;
}

/** Removing a folder moves its notes to Personal (never deletes content). */
export function deleteFolder(name: string) {
  if (PROTECTED_FOLDERS.includes(name)) return 'Default folders cannot be removed.';
  update((w) => {
    if (!w.folders.includes('Personal')) w.folders.push('Personal');
    w.folders = w.folders.filter((f) => f !== name);
    for (const x of [...w.notes, ...w.trash]) if (x.folder === name) x.folder = 'Personal';
  });
  return null;
}

/** Idempotent per local date (l.355). Returns the note id. */
export function openDailyNote(today = todayLocal()): ID {
  const w = getWorkspace();
  const existing = w.notes.find((x) => x.daily === today && !x.archived);
  if (existing) return existing.id;
  const n = blankNote(w, {
    title: formatDate(today, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    body: '<h2>What matters today</h2><p><br></p><h2>Notes and ideas</h2><p><br></p>',
    tags: 'daily',
    daily: today,
    date: today,
  });
  update((x) => {
    x.notes.unshift(n);
  });
  return n.id;
}

/** Quick capture: a note into Inbox, or an unscheduled task. */
export function quickCapture(kind: 'note' | 'task', title: string, details: string) {
  const t = title.trim();
  if (!t) return 'Enter a title.';
  update((w) => {
    if (kind === 'task') {
      w.tasks.unshift({
        id: uid(),
        title: t,
        desc: details.trim(),
        date: '',
        done: false,
        priority: 'Normal',
        subtasks: [],
        status: 'To do',
      });
    } else {
      w.notes.unshift(
        blankNote(w, {
          title: t,
          body: esc(details.trim()).replace(/\n/g, '<br>'),
          folder: 'Inbox',
        }),
      );
    }
  });
  return null;
}

export function saveWebLink(url: string, title: string, excerpt: string) {
  const u = url.trim();
  if (!isSafeWebUrl(u)) return 'Enter an http or https link.';
  update((w) => {
    w.notes.unshift(
      blankNote(w, {
        title: title.trim() || u,
        body: `<a href="${esc(u)}">${esc(u)}</a><br>${esc(excerpt.trim()).replace(/\n/g, '<br>')}`,
        folder: 'Inbox',
        tags: 'web',
      }),
    );
  });
  return null;
}

/** Selected text → unscheduled task linked to its source note (l.183). */
export function textToTask(title: string, noteId?: ID) {
  const t = title.trim();
  if (!t) return null;
  const id = uid();
  update((w) => {
    w.tasks.unshift({
      id,
      title: t,
      date: '',
      priority: 'Normal',
      done: false,
      subtasks: [],
      status: 'To do',
      note: noteId || '',
    });
  });
  return id;
}

export const MAX_IMPORT_BYTES = 500_000;

/** Markdown/plain text → note HTML (prototype formatMarkdown, extended with lists/checkboxes/links). */
export function markdownToHtml(text: string) {
  const lines = esc(text.replace(/\r\n?/g, '\n')).split('\n');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  const inline = (s: string) =>
    s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of lines) {
    const l = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if ((m = l.match(/^(#{1,3}) (.*)$/))) {
      close();
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
    } else if ((m = l.match(/^\s*[-*] \[( |x|X)\] (.*)$/))) {
      close();
      out.push(`<div><input type="checkbox"${m[1].trim() ? ' checked' : ''}> ${inline(m[2])}</div>`);
    } else if ((m = l.match(/^\s*[-*] (.*)$/))) {
      if (list !== 'ul') {
        close();
        out.push('<ul>');
        list = 'ul';
      }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = l.match(/^\s*\d+[.)] (.*)$/))) {
      if (list !== 'ol') {
        close();
        out.push('<ol>');
        list = 'ol';
      }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = l.match(/^&gt; ?(.*)$/))) {
      close();
      out.push(`<blockquote>${inline(m[1])}</blockquote>`);
    } else if (/^(-{3,}|\*{3,})$/.test(l)) {
      close();
      out.push('<hr>');
    } else if (!l.trim()) {
      close();
    } else {
      close();
      out.push(`<p>${inline(l)}</p>`);
    }
  }
  close();
  return sanitizeHtml(out.join(''));
}

/** Note HTML → Markdown for export (prototype htmlToMarkdown, DOM-free). */
export function htmlToMarkdown(html: string) {
  return sanitizeHtml(html)
    .replace(/<h([1-3])>(.*?)<\/h\1>/gi, (_, l, t) => `\n${'#'.repeat(Number(l))} ${t}\n`)
    .replace(/<input type="checkbox" checked="">/gi, '[x] ')
    .replace(/<input type="checkbox">/gi, '[ ] ')
    .replace(/<(strong|b)>(.*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)>(.*?)<\/\1>/gi, '*$2*')
    .replace(/<code>(.*?)<\/code>/gi, '`$1`')
    .replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)')
    .replace(/<li>(.*?)<\/li>/gi, '- $1\n')
    .replace(/<blockquote>(.*?)<\/blockquote>/gi, '> $1\n')
    .replace(/<hr>/gi, '\n---\n')
    .replace(/<img[^>]*>/gi, '[image]')
    .replace(/<\/(p|div|tr|h[1-6]|pre)>|<br>/gi, '\n')
    .replace(/<\/t[hd]>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const noteToMarkdown = (n: Pick<Note, 'title' | 'body'>) => `# ${n.title || 'Untitled'}\n\n${htmlToMarkdown(n.body)}\n`;

export const safeFilename = (s: string) => (s || 'Untitled').replace(/[^a-z0-9 _.-]/gi, '_').slice(0, 80);

export function wordCount(html: string) {
  const t = plain(html);
  return { words: t ? t.split(/\s+/).length : 0, chars: t.length };
}

export const MAX_FILE_BYTES = 750_000;
export const MAX_NOTE_FILES_BYTES = 1_500_000;
export const MAX_IMAGE_BYTES = 1_500_000;
export const ATTACHMENT_EXTENSIONS = ['pdf', 'txt', 'md', 'csv', 'png', 'jpg', 'jpeg', 'webp', 'mp3', 'wav', 'webm', 'm4a'];

export function attachmentError(files: { size?: number }[], name: string, size: number) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (!ATTACHMENT_EXTENSIONS.includes(ext)) return 'This file type is not supported.';
  if (size > MAX_FILE_BYTES || files.reduce((a, f) => a + (f.size || 0), 0) + size > MAX_NOTE_FILES_BYTES) {
    return 'Attachments: 750 KB per file, 1.5 MB per note.';
  }
  return null;
}

/** Notes that link to this one (backlinks), excluding trashed notes. */
export const backlinks = (notes: Note[], id: string) => notes.filter((n) => n.id !== id && !n.deletedAt && n.links.includes(id));

/** A standalone printable HTML document for a note (Print / PDF). The body is already sanitized. */
export function notePrintHtml(n: Note) {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(n.title || 'Untitled')}</title><style>
body{font:12pt/1.55 -apple-system,system-ui,sans-serif;color:#14213D;margin:48px}
h1,h2,h3{font-family:Georgia,serif;line-height:1.2}h1.title{font-size:26pt;margin:0 0 4px}
.meta{color:#6B7280;font-size:10pt;margin-bottom:24px}img{max-width:100%}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px}
blockquote{border-left:3px solid #14213D;margin:0;padding-left:12px;color:#555}
</style></head><body><h1 class="title">${esc(n.title || 'Untitled')}</h1>
<div class="meta">${esc(n.folder)} · ${esc(n.date)}${
    n.tags
      ? ' · ' +
        esc(
          tagList(n)
            .map((t) => '#' + t)
            .join(' '),
        )
      : ''
  }</div>${n.body}</body></html>`;
}
