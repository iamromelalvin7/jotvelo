import { addProperty, addRow, coerce, createDatabase, deleteProperty, displayValue, normalizeDatabase, queryView, saveView, setCell, type Database } from '@/domain/databases';
import { normalizeWorkspace } from '@/domain/normalize';
import { sampleWorkspace } from '@/domain/sample';
import type { Workspace } from '@/domain/types';
import { diffWorkspace } from '@/storage/diff';

function setup() {
  const w: Workspace = sampleWorkspace('2026-12-24');
  const id = createDatabase(w, 'Reading list');
  const db = () => w.databases.find((d) => d.id === id) as Database;
  const [name, status] = db().properties;
  const prop = (pid: string) => db().properties.find((x) => x.id === pid)!;
  const pages = prop(addProperty(w, id, 'Pages', 'number'));
  const read = prop(addProperty(w, id, 'Read', 'checkbox'));
  const due = prop(addProperty(w, id, 'Due', 'date'));
  const notes = prop(addProperty(w, id, 'Notes', 'relation', { target: 'notes' }));
  const r1 = addRow(w, id, { [name.id]: 'Dune', [status.id]: 'Done', [pages.id]: 612, [read.id]: true, [due.id]: '2026-12-01' });
  const r2 = addRow(w, id, { [name.id]: 'Atomic Habits', [status.id]: 'In progress', [pages.id]: '320', [due.id]: '2027-01-10', [notes.id]: [w.notes[0].id] });
  const r3 = addRow(w, id, { [name.id]: 'Unread book', [status.id]: 'Not started' });
  return { w, id, db, p: { name, status, pages, read, due, notes }, r: [r1, r2, r3] };
}

describe('databases', () => {
  it('coerces values to the property type and rejects invalid ones', () => {
    const { db, p } = setup();
    expect(coerce(p.pages, '1,200')).toBe(1200);
    expect(coerce(p.pages, 'abc')).toBeNull();
    expect(coerce(p.status, 'Nope')).toBeNull();
    expect(coerce(p.due, '2026-13-45')).toBeNull();
    expect(coerce(p.due, '2026-02-03')).toBe('2026-02-03');
    expect(coerce(p.read, 'true')).toBe(true);
    expect(coerce(p.notes, ['a', 'a', 3])).toEqual(['a']);
    expect(db().rows[1].values[p.pages.id]).toBe(320);
  });

  it('filters (AND) and sorts views, empties last', () => {
    const { w, db, p } = setup();
    const titles = (view: Parameters<typeof queryView>[2]) => queryView(w, db(), view).map((r) => r.values[p.name.id]);
    expect(titles({ id: 'v', name: 'v', filters: [{ prop: p.read.id, op: 'checked' }] })).toEqual(['Dune']);
    expect(titles({ id: 'v', name: 'v', filters: [{ prop: p.pages.id, op: 'gt', value: '400' }] })).toEqual(['Dune']);
    expect(
      titles({
        id: 'v',
        name: 'v',
        filters: [
          { prop: p.status.id, op: 'isNot', value: 'Done' },
          { prop: p.pages.id, op: 'notEmpty' },
        ],
      }),
    ).toEqual(['Atomic Habits']);
    expect(titles({ id: 'v', name: 'v', filters: [{ prop: p.due.id, op: 'lt', value: '2027-01-01' }] })).toEqual(['Dune']);
    expect(titles({ id: 'v', name: 'v', filters: [{ prop: p.name.id, op: 'contains', value: 'HABIT' }] })).toEqual(['Atomic Habits']);
    expect(titles({ id: 'v', name: 'v', filters: [], sort: { prop: p.pages.id, dir: 'asc' } })).toEqual(['Atomic Habits', 'Dune', 'Unread book']);
    expect(titles({ id: 'v', name: 'v', filters: [], sort: { prop: p.pages.id, dir: 'desc' } })).toEqual(['Dune', 'Atomic Habits', 'Unread book']);
    // select sorts by option order, not alphabetically
    expect(titles({ id: 'v', name: 'v', filters: [], sort: { prop: p.status.id, dir: 'asc' } })).toEqual(['Unread book', 'Atomic Habits', 'Dune']);
  });

  it('relations show titles of related records and drop deleted ones; filter on relation title', () => {
    const { w, db, p } = setup();
    const row = db().rows[1];
    expect(displayValue(w, p.notes, row.values[p.notes.id])).toBe(w.notes[0].title);
    expect(queryView(w, db(), { id: 'v', name: 'v', filters: [{ prop: p.notes.id, op: 'contains', value: w.notes[0].title.slice(0, 5) }] })).toHaveLength(1);
    w.notes[0].deletedAt = '2026-12-24T00:00:00Z';
    expect(displayValue(w, p.notes, row.values[p.notes.id])).toBe('');
  });

  it('validates property names, and deleting a property cleans rows and views', () => {
    const { w, id, db, p } = setup();
    expect(() => addProperty(w, id, 'pages', 'text')).toThrow('already');
    expect(() => addProperty(w, id, '  ', 'text')).toThrow('name');
    saveView(w, id, { id: 'v1', name: 'Long', filters: [{ prop: p.pages.id, op: 'gt', value: '100' }], sort: { prop: p.pages.id, dir: 'desc' } });
    deleteProperty(w, id, p.pages.id);
    expect(db().rows.every((r) => !(p.pages.id in r.values))).toBe(true);
    expect(db().views.find((v) => v.id === 'v1')).toEqual({ id: 'v1', name: 'Long', filters: [] });
  });

  it('survives storage, sync and backup: one changed cell is one changed record; tampered data is repaired', () => {
    const { w, id, p, r } = setup();
    const before = structuredClone(w);
    setCell(w, id, r[2], p.read.id, true);
    const changes = diffWorkspace(before, w);
    expect(changes.filter((c) => c.type === 'put')).toEqual([expect.objectContaining({ kind: 'databases', id })]);
    const repaired = normalizeDatabase({ id: 'x', properties: [{ id: 'a', name: 'A', type: 'evil' }], rows: [{ id: 'r', values: { a: 1, b: 2 } }], views: [] });
    expect(repaired?.properties[0].type).toBe('text');
    expect(repaired?.views).toHaveLength(1);
    const n = normalizeWorkspace(JSON.parse(JSON.stringify(w)), '2026-12-24');
    expect(n.databases[0].rows).toHaveLength(3);
    expect(normalizeWorkspace({}, '2026-12-24').databases).toEqual([]);
  });
});
