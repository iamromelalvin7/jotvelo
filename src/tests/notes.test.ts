import { backlinks, notePrintHtml ,
  addFolder,
  archiveNote,
  attachmentError,
  blankNote,
  deleteFolder,
  filterNotes,
  htmlToMarkdown,
  markdownToHtml,
  openDailyNote,
  pinNote,
  purgeNote,
  quickCapture,
  renameFolder,
  restoreNote,
  restoreVersion,
  saveNote,
  saveWebLink,
  textToTask,
  trashNote,
} from '@/domain/notes';

import { memoryRepository } from '@/storage/diff';
import { flush, getWorkspace, initStore } from '@/storage/store';

const TODAY = '2026-12-24';
beforeEach(async () => {
  await initStore(memoryRepository(), TODAY);
});
const note = (id: string) => getWorkspace().notes.find((n) => n.id === id);

describe('saving notes', () => {
  it('does not create an untouched new note, but saves one with content', async () => {
    const draft = blankNote(getWorkspace());
    expect(saveNote(draft).saved).toBe(false);
    expect(note(draft.id)).toBeUndefined();
    expect(saveNote({ ...draft, body: '<p>Hello</p>' }).saved).toBe(true);
    await flush();
    expect(note(draft.id)?.title).toBe('Untitled');
  });

  it('snapshots the previous version once per editing session, keeping at most 15', async () => {
    const first = saveNote({ ...note('n1')!, body: '<p>v1</p>' });
    expect(first.versioned).toBe(true);
    const second = saveNote({ ...note('n1')!, body: '<p>v2</p>' }, { sessionVersioned: true });
    expect(second.versioned).toBe(false);
    await flush();
    expect(note('n1')!.versions).toHaveLength(1);
    for (let i = 0; i < 20; i++) saveNote({ ...note('n1')!, body: `<p>x${i}</p>` });
    await flush();
    expect(note('n1')!.versions).toHaveLength(15);
  });

  it('sanitizes the body on save', async () => {
    saveNote({ ...note('n1')!, body: '<p onclick="x">a</p><script>b</script>' });
    await flush();
    expect(note('n1')!.body).toBe('<p>a</p>');
  });

  it('restores an older version and keeps the current one as a version', async () => {
    const original = note('n1')!.body;
    saveNote({ ...note('n1')!, body: '<p>new</p>' });
    await restoreVersion('n1', 0);
    expect(note('n1')!.body).toBe(original);
    expect(note('n1')!.versions.at(-1)!.body).toBe('<p>new</p>');
  });
});

describe('note lifecycle', () => {
  it('pins, archives, trashes, restores and purges', async () => {
    pinNote('n2');
    archiveNote('n3');
    await flush();
    expect(note('n2')!.pinned).toBe(true);
    expect(filterNotes(getWorkspace(), 'All', '', 'Recent').map((n) => n.id)).not.toContain('n3');
    expect(filterNotes(getWorkspace(), 'Archive', '', 'Recent').map((n) => n.id)).toEqual(['n3']);
    trashNote('n2');
    await flush();
    expect(note('n2')).toBeUndefined();
    expect(getWorkspace().trash[0].deletedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    restoreNote('n2');
    await flush();
    expect(note('n2')).toBeDefined();
    expect(getWorkspace().trash).toHaveLength(0);
    trashNote('n2');
    purgeNote('n2');
    await flush();
    expect(getWorkspace().trash).toHaveLength(0);
    expect(note('n2')).toBeUndefined();
  });
});

describe('search and filters', () => {
  it('matches every word across title, body and tags; filters by folder, pin and tag', () => {
    const w = getWorkspace();
    expect(filterNotes(w, 'All', 'business ideas', 'Recent').map((n) => n.id)).toEqual(['n2']);
    expect(filterNotes(w, 'Work', '', 'Recent').every((n) => n.folder === 'Work')).toBe(true);
    expect(filterNotes(w, '#ideas', '', 'Recent').length).toBeGreaterThan(0);
    expect(filterNotes(w, 'All', 'zzzz-nothing', 'Recent')).toEqual([]);
    const titles = filterNotes(w, 'All', '', 'Title').map((n) => n.title);
    expect([...titles].sort((a, b) => a.localeCompare(b))).toEqual(titles);
  });
});

describe('folders', () => {
  it('validates names, renames with notes, and moves notes to Personal on delete', async () => {
    expect(addFolder('')).toMatch(/Enter/);
    expect(addFolder('Work')).toMatch(/exists/);
    expect(addFolder('Trash')).toMatch(/unique/);
    expect(addFolder('#tag')).toMatch(/unique/);
    expect(addFolder('Side projects')).toBeNull();
    await flush();
    expect(renameFolder('Personal', 'Me')).toMatch(/Default/);
    expect(renameFolder('Work', 'Job')).toBeNull();
    await flush();
    expect(getWorkspace().notes.some((n) => n.folder === 'Work')).toBe(false);
    expect(getWorkspace().notes.some((n) => n.folder === 'Job')).toBe(true);
    expect(deleteFolder('Inbox')).toMatch(/Default/);
    deleteFolder('Job');
    await flush();
    expect(getWorkspace().folders).not.toContain('Job');
    expect(getWorkspace().notes.some((n) => n.folder === 'Job')).toBe(false);
  });
});

describe('creation flows', () => {
  it('opens the same daily note for a date', async () => {
    const a = openDailyNote(TODAY);
    await flush();
    const b = openDailyNote(TODAY);
    expect(a).toBe(b);
    expect(getWorkspace().notes.filter((n) => n.daily === TODAY)).toHaveLength(1);
    expect(openDailyNote('2026-12-25')).not.toBe(a);
  });

  it('quick captures into Inbox or as an unscheduled task, escaping text', async () => {
    expect(quickCapture('note', '  ', '')).toMatch(/title/);
    quickCapture('note', 'Idea', '<b>not html</b>\nline 2');
    quickCapture('task', 'Call mum', '');
    await flush();
    const n = getWorkspace().notes[1].title === 'Idea' ? getWorkspace().notes[1] : getWorkspace().notes[0];
    expect(n.folder).toBe('Inbox');
    expect(n.body).toBe('&lt;b&gt;not html&lt;/b&gt;<br>line 2');
    const t = getWorkspace().tasks[0];
    expect(t.title).toBe('Call mum');
    expect(t.date).toBe('');
  });

  it('saves only http(s) web links', async () => {
    expect(saveWebLink('javascript:alert(1)', '', '')).toMatch(/http/);
    expect(saveWebLink('https://example.com/a', '', 'Some text')).toBeNull();
    await flush();
    const n = getWorkspace().notes[0];
    expect(n.title).toBe('https://example.com/a');
    expect(n.tags).toBe('web');
  });

  it('turns selected text into a linked task', async () => {
    const id = textToTask('Follow up', 'n1');
    await flush();
    expect(getWorkspace().tasks.find((t) => t.id === id)!.note).toBe('n1');
    expect(textToTask('   ')).toBeNull();
  });
});

describe('markdown', () => {
  it('imports headings, lists, checkboxes, quotes, links and escapes HTML', () => {
    const html = markdownToHtml('# Title\n\n- a\n- b\n\n1. one\n- [x] done\n- [ ] todo\n> quote\n[site](https://x.com) and <script>bad</script>\n---');
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>');
    expect(html).toContain('<ol><li>one</li></ol>');
    expect(html).toContain('<input type="checkbox" checked=""> done');
    expect(html).toContain('<blockquote>quote</blockquote>');
    expect(html).toContain('<a href="https://x.com"');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<hr>');
  });

  it('exports note HTML back to readable Markdown', () => {
    const md = htmlToMarkdown('<h2>Plan</h2><p><b>Bold</b> &amp; <i>it</i></p><ul><li>x</li></ul><div><input type="checkbox" checked> ok</div><a href="https://a.com">a</a>');
    expect(md).toContain('## Plan');
    expect(md).toContain('**Bold** & *it*');
    expect(md).toContain('- x');
    expect(md).toContain('[x]  ok');
    expect(md).toContain('[a](https://a.com)');
  });
});

describe('attachments', () => {
  it('enforces type and size limits', () => {
    expect(attachmentError([], 'virus.exe', 10)).toMatch(/type/);
    expect(attachmentError([], 'a.pdf', 800_000)).toMatch(/750/);
    expect(attachmentError([{ size: 700_000 }, { size: 700_000 }], 'b.png', 200_000)).toMatch(/1.5/);
    expect(attachmentError([], 'c.m4a', 100_000)).toBeNull();
  });
});

describe('blankNote', () => {
  it('ignores undefined overrides so defaults survive', () => {
    const n = blankNote(getWorkspace(), { folder: undefined, title: 'x' });
    expect(n.folder).toBe('Personal');
    expect(n.title).toBe('x');
  });
});

describe('templates', () => {
  it('ships 12 built-in templates, each heading followed by a writable paragraph', () => {
    const { builtInTemplates, journalTemplates } = jest.requireActual('@/domain/templates');
    expect(builtInTemplates).toHaveLength(12);
    for (const t of [...builtInTemplates.map((x: { body: string }) => x.body), ...Object.values(journalTemplates)] as string[]) {
      expect(t).not.toMatch(/<\/h2><h2>/);
      expect(t.trim().endsWith('</h2>')).toBe(false);
    }
  });
});

describe('backlinks and print', () => {
  it('lists notes that link here, excluding trashed ones and itself', () => {
    const base = { title: '', body: '', folder: 'Personal', tags: '', date: '2026-12-24', pinned: false, files: [], versions: [] };
    const notes = [
      { ...base, id: 'a', links: ['b'] },
      { ...base, id: 'b', links: ['b'] },
      { ...base, id: 'c', links: ['b'], deletedAt: '2026-12-24' },
    ];
    expect(backlinks(notes, 'b').map((n) => n.id)).toEqual(['a']);
  });

  it('builds a printable document with an escaped title and the sanitized body', () => {
    const html = notePrintHtml({ id: 'x', title: '<Plan & do>', body: '<p>Body</p>', folder: 'Work', tags: 'a, b', date: '2026-12-24', pinned: false, links: [], files: [], versions: [] });
    expect(html).toContain('&lt;Plan &amp; do&gt;');
    expect(html).toContain('<p>Body</p>');
    expect(html).toContain('#a #b');
  });
});
