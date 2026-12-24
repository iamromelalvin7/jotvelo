import { uid } from './normalize';
import type { Workspace } from './types';

/**
 * Structured databases: a table of rows with typed properties, saved views (filter + sort) and
 * relations to notes, tasks and projects. Values are stored by property id, so renaming a property
 * never touches the rows.
 */
export const PROPERTY_TYPES = ['text', 'number', 'select', 'date', 'checkbox', 'relation'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
export const PROPERTY_LABEL: Record<PropertyType, string> = { text: 'Text', number: 'Number', select: 'Select', date: 'Date', checkbox: 'Checkbox', relation: 'Relation' };
export type RelationTarget = 'notes' | 'tasks' | 'projects';
export const RELATION_LABEL: Record<RelationTarget, string> = { notes: 'Notes', tasks: 'Tasks', projects: 'Projects' };

export type Property = { id: string; name: string; type: PropertyType; options?: string[]; target?: RelationTarget };
export type CellValue = string | number | boolean | string[] | null;
export type DbRow = { id: string; values: Record<string, CellValue>; created: string };
export type FilterOp = 'contains' | 'is' | 'isNot' | 'empty' | 'notEmpty' | 'gt' | 'lt' | 'checked' | 'unchecked';
export type Filter = { prop: string; op: FilterOp; value?: string };
export type DbView = { id: string; name: string; filters: Filter[]; sort?: { prop: string; dir: 'asc' | 'desc' } };
export type Database = { id: string; title: string; properties: Property[]; rows: DbRow[]; views: DbView[]; updated: string };

export const OPS_FOR: Record<PropertyType, FilterOp[]> = {
  text: ['contains', 'is', 'empty', 'notEmpty'],
  number: ['is', 'gt', 'lt', 'empty', 'notEmpty'],
  select: ['is', 'isNot', 'empty', 'notEmpty'],
  date: ['is', 'gt', 'lt', 'empty', 'notEmpty'],
  checkbox: ['checked', 'unchecked'],
  relation: ['contains', 'empty', 'notEmpty'],
};
export const OP_LABEL: Record<FilterOp, string> = {
  contains: 'contains',
  is: 'is',
  isNot: 'is not',
  empty: 'is empty',
  notEmpty: 'is not empty',
  gt: 'is after / above',
  lt: 'is before / below',
  checked: 'is checked',
  unchecked: 'is not checked',
};

const now = () => new Date().toISOString();

export function blankDatabase(title = 'Untitled database'): Database {
  const name: Property = { id: uid(), name: 'Name', type: 'text' };
  const status: Property = { id: uid(), name: 'Status', type: 'select', options: ['Not started', 'In progress', 'Done'] };
  return { id: uid(), title, properties: [name, status], rows: [], views: [{ id: uid(), name: 'All', filters: [] }], updated: now() };
}

/** Coerce any input to what the property type stores; null means empty. */
export function coerce(p: Property, v: unknown): CellValue {
  if (v === null || v === undefined || v === '') return null;
  switch (p.type) {
    case 'text':
      return String(v).slice(0, 5000);
    case 'number': {
      const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    case 'select':
      return p.options?.includes(String(v)) ? String(v) : null;
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(String(v))) ? String(v) : null;
    case 'checkbox':
      return v === true || v === 'true';
    case 'relation':
      return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string'))] : null;
  }
}

export function isEmpty(v: CellValue | undefined) {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
}

/** Title of a related record, or null if it no longer exists (deleted). */
export function relationTitle(w: Pick<Workspace, 'notes' | 'tasks' | 'projects'>, target: RelationTarget, id: string) {
  const r = (w[target] as { id: string; title?: string; name?: string; deletedAt?: string }[]).find((x) => x.id === id && !x.deletedAt);
  return r ? r.title || r.name || 'Untitled' : null;
}

export function displayValue(w: Pick<Workspace, 'notes' | 'tasks' | 'projects'>, p: Property, v: CellValue | undefined): string {
  if (isEmpty(v)) return '';
  if (p.type === 'checkbox') return v ? 'Yes' : 'No';
  if (p.type === 'relation')
    return (v as string[])
      .map((id) => relationTitle(w, p.target ?? 'notes', id))
      .filter(Boolean)
      .join(', ');
  return String(v);
}

function matches(w: Pick<Workspace, 'notes' | 'tasks' | 'projects'>, p: Property, f: Filter, v: CellValue | undefined) {
  const q = (f.value ?? '').toLowerCase();
  switch (f.op) {
    case 'empty':
      return isEmpty(v);
    case 'notEmpty':
      return !isEmpty(v);
    case 'checked':
      return v === true;
    case 'unchecked':
      return v !== true;
    case 'contains':
      return displayValue(w, p, v).toLowerCase().includes(q);
    case 'is':
      return p.type === 'number' ? v === Number(f.value) : String(v ?? '').toLowerCase() === q;
    case 'isNot':
      return String(v ?? '').toLowerCase() !== q;
    case 'gt':
    case 'lt': {
      if (isEmpty(v)) return false;
      const a = p.type === 'number' ? (v as number) : String(v);
      const b = p.type === 'number' ? Number(f.value) : (f.value ?? '');
      return f.op === 'gt' ? a > b : a < b;
    }
  }
}

/** Rows a view shows: every filter must match (AND); then the sort, empties last; ties keep row order. */
export function queryView(w: Pick<Workspace, 'notes' | 'tasks' | 'projects'>, db: Database, view: DbView): DbRow[] {
  const props = new Map(db.properties.map((p) => [p.id, p]));
  let rows = db.rows.filter((r) => view.filters.every((f) => !props.get(f.prop) || matches(w, props.get(f.prop)!, f, r.values[f.prop])));
  const sort = view.sort && props.get(view.sort.prop);
  if (sort && view.sort) {
    const dir = view.sort.dir === 'asc' ? 1 : -1;
    const key = (r: DbRow) => {
      const v = r.values[sort.id];
      if (sort.type === 'select') return sort.options?.indexOf(String(v)) ?? -1;
      if (sort.type === 'number' || sort.type === 'checkbox') return Number(v);
      return displayValue(w, sort, v).toLowerCase();
    };
    rows = rows
      .map((r, i) => ({ r, i, k: key(r), e: isEmpty(r.values[sort.id]) }))
      .sort((a, b) => (a.e !== b.e ? (a.e ? 1 : -1) : a.k < b.k ? -dir : a.k > b.k ? dir : a.i - b.i))
      .map((x) => x.r);
  }
  return rows;
}

// ---- mutations (on a draft, inside store.update) ----
const find = (w: Workspace, id: string) => w.databases.find((d) => d.id === id);
const touch = (d: Database) => (d.updated = now());

export function createDatabase(w: Workspace, title?: string) {
  const d = blankDatabase(title?.trim() || undefined);
  w.databases.unshift(d);
  return d.id;
}
export function renameDatabase(w: Workspace, id: string, title: string) {
  const d = find(w, id);
  if (!d) return;
  d.title = title.slice(0, 200);
  touch(d);
}
export function deleteDatabase(w: Workspace, id: string) {
  w.databases = w.databases.filter((d) => d.id !== id);
}
export function addProperty(w: Workspace, id: string, name: string, type: PropertyType, extra: { options?: string[]; target?: RelationTarget } = {}) {
  const d = find(w, id);
  const n = name.trim();
  if (!d || !n) throw new Error('A property needs a name.');
  if (d.properties.some((p) => p.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already a property called ${n}.`);
  if (d.properties.length >= 30) throw new Error('A database can have up to 30 properties.');
  const p: Property = { id: uid(), name: n.slice(0, 60), type };
  if (type === 'select') p.options = [...new Set((extra.options ?? []).map((o) => o.trim()).filter(Boolean))];
  if (type === 'relation') p.target = extra.target ?? 'notes';
  d.properties.push(p);
  touch(d);
  return p.id;
}
export function addOption(w: Workspace, id: string, propId: string, label: string) {
  const p = find(w, id)?.properties.find((x) => x.id === propId);
  const l = label.trim().slice(0, 60);
  if (!p || p.type !== 'select' || !l) return '';
  p.options = [...new Set([...(p.options ?? []), l])];
  return l;
}
export function deleteProperty(w: Workspace, id: string, propId: string) {
  const d = find(w, id);
  if (!d || d.properties.length <= 1) return;
  d.properties = d.properties.filter((p) => p.id !== propId);
  for (const r of d.rows) delete r.values[propId];
  for (const v of d.views) {
    v.filters = v.filters.filter((f) => f.prop !== propId);
    if (v.sort?.prop === propId) delete v.sort;
  }
  touch(d);
}
export function addRow(w: Workspace, id: string, values: Record<string, unknown> = {}) {
  const d = find(w, id);
  if (!d) return '';
  const row: DbRow = { id: uid(), values: {}, created: now() };
  for (const p of d.properties) row.values[p.id] = coerce(p, values[p.id]);
  d.rows.push(row);
  touch(d);
  return row.id;
}
export function setCell(w: Workspace, id: string, rowId: string, propId: string, value: unknown) {
  const d = find(w, id);
  const p = d?.properties.find((x) => x.id === propId);
  const r = d?.rows.find((x) => x.id === rowId);
  if (!d || !p || !r) return;
  r.values[propId] = coerce(p, value);
  touch(d);
}
export function deleteRow(w: Workspace, id: string, rowId: string) {
  const d = find(w, id);
  if (!d) return;
  d.rows = d.rows.filter((r) => r.id !== rowId);
  touch(d);
}
export function saveView(w: Workspace, id: string, view: DbView) {
  const d = find(w, id);
  if (!d) return;
  const i = d.views.findIndex((v) => v.id === view.id);
  if (i >= 0) d.views[i] = view;
  else d.views.push(view);
  touch(d);
}
export function deleteView(w: Workspace, id: string, viewId: string) {
  const d = find(w, id);
  if (!d || d.views.length <= 1) return;
  d.views = d.views.filter((v) => v.id !== viewId);
  touch(d);
}

/** Repair a stored database (sync, backup, older versions): drop unknown props/values, keep at least one view. */
export function normalizeDatabase(raw: unknown): Database | null {
  const d = raw as Database;
  if (!d || typeof d !== 'object' || typeof d.id !== 'string') return null;
  const props = (Array.isArray(d.properties) ? d.properties : []).filter((p) => p && typeof p.id === 'string' && (PROPERTY_TYPES as readonly string[]).includes(p.type));
  const ids = new Set(props.map((p) => p.id));
  const rows = (Array.isArray(d.rows) ? d.rows : [])
    .filter((r) => r && typeof r.id === 'string')
    .map((r) => ({ id: r.id, created: typeof r.created === 'string' ? r.created : now(), values: Object.fromEntries(props.map((p) => [p.id, coerce(p, (r.values ?? {})[p.id])])) }));
  const views = (Array.isArray(d.views) ? d.views : [])
    .filter((v) => v && typeof v.id === 'string')
    .map((v) => ({ id: v.id, name: String(v.name || 'View'), filters: (Array.isArray(v.filters) ? v.filters : []).filter((f) => ids.has(f.prop)), ...(v.sort && ids.has(v.sort.prop) ? { sort: v.sort } : {}) }));
  return {
    id: d.id,
    title: typeof d.title === 'string' ? d.title : 'Untitled database',
    properties: props.length ? props : [{ id: uid(), name: 'Name', type: 'text' }],
    rows,
    views: views.length ? views : [{ id: uid(), name: 'All', filters: [] }],
    updated: typeof d.updated === 'string' ? d.updated : now(),
  };
}
