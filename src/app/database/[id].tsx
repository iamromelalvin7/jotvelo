import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { Button, ChipStrip, IconButton } from '@/components/forms';
import { Icon } from '@/components/icon';
import { confirmAction, notify, promptText, showActions } from '@/components/overlays';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, T } from '@/components/ui';
import {
  addOption,
  addProperty,
  addRow,
  deleteDatabase,
  deleteProperty,
  deleteRow,
  deleteView,
  displayValue,
  OP_LABEL,
  OPS_FOR,
  PROPERTY_LABEL,
  PROPERTY_TYPES,
  queryView,
  RELATION_LABEL,
  relationTitle,
  renameDatabase,
  saveView,
  setCell,
  type Database,
  type DbRow,
  type DbView,
  type Filter,
  type Property,
  type RelationTarget,
} from '@/domain/databases';
import { uid } from '@/domain/normalize';
import type { Workspace } from '@/domain/types';
import { update, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const COL = 150;
const ROW = 50;
const run = (f: (w: Workspace) => void) => update(f).catch((e) => notify('Could not save', (e as Error).message));
const guard = (f: (w: Workspace) => void) => (w: Workspace) => {
  try {
    f(w);
  } catch (e) {
    notify((e as Error).message);
  }
};

function filterLabel(db: Database, f: Filter) {
  const p = db.properties.find((x) => x.id === f.prop);
  return p ? `${p.name} ${OP_LABEL[f.op]}${f.value === undefined ? '' : ` ${f.value}`}` : '';
}

export default function DatabaseScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useWorkspace((w) => w.databases.find((d) => d.id === id));
  const notes = useWorkspace((w) => w.notes);
  const tasks = useWorkspace((w) => w.tasks);
  const projects = useWorkspace((w) => w.projects);
  const refs = { notes, tasks, projects };
  const [viewId, setViewId] = useState<string>('');

  if (!db)
    return (
      <Screen title="Database" back tabBar={false}>
        <Empty>This database was deleted.</Empty>
      </Screen>
    );
  const view = db.views.find((v) => v.id === viewId) ?? db.views[0];
  const rows = queryView(refs, db, view);
  const put = (v: DbView) => run((w) => saveView(w, db.id, v));

  const newProperty = () =>
    promptText('Property name', '', (name) =>
      showActions(
        `Type for “${name}”`,
        PROPERTY_TYPES.map((type) => ({
          label: PROPERTY_LABEL[type],
          onPress: () => {
            if (type === 'select') promptText('Options, separated by commas', '', (o) => run(guard((w) => void addProperty(w, db.id, name, type, { options: o.split(',') }))));
            else if (type === 'relation')
              showActions(
                'Link to',
                (Object.keys(RELATION_LABEL) as RelationTarget[]).map((target) => ({ label: RELATION_LABEL[target], onPress: () => run(guard((w) => void addProperty(w, db.id, name, type, { target }))) })),
              );
            else run(guard((w) => void addProperty(w, db.id, name, type)));
          },
        })),
      ),
    );

  const menu = () =>
    showActions(db.title, [
      { label: 'Rename', onPress: () => promptText('Rename database', db.title, (v) => run((w) => renameDatabase(w, db.id, v))) },
      { label: 'Add property', onPress: newProperty },
      { label: 'New view', onPress: () => promptText('View name', '', (name) => name.trim() && put({ id: uid(), name: name.trim(), filters: [] })) },
      ...(db.views.length > 1 ? [{ label: `Delete view “${view.name}”`, destructive: true, onPress: () => (run((w) => deleteView(w, db.id, view.id)), setViewId('')) }] : []),
      {
        label: 'Delete database',
        destructive: true,
        onPress: () => confirmAction(`Delete ${db.title}?`, 'All of its rows and views are removed. Linked notes and tasks stay.', 'Delete', async () => (router.back(), await run((w) => deleteDatabase(w, db.id)))),
      },
    ]);

  const addFilter = () =>
    showActions(
      'Filter by',
      db.properties.map((p) => ({
        label: p.name,
        onPress: () =>
          showActions(
            p.name,
            OPS_FOR[p.type].map((op) => ({
              label: OP_LABEL[op],
              onPress: () => {
                const save = (value?: string) => put({ ...view, filters: [...view.filters, { prop: p.id, op, ...(value !== undefined ? { value } : {}) }] });
                if (['empty', 'notEmpty', 'checked', 'unchecked'].includes(op)) save();
                else if (p.type === 'select')
                  showActions(
                    p.name,
                    (p.options ?? []).map((o) => ({ label: o, onPress: () => save(o) })),
                  );
                else promptText(`${p.name} ${OP_LABEL[op]}`, '', (v) => save(v), p.type === 'date' ? 'YYYY-MM-DD' : '');
              },
            })),
          ),
      })),
    );

  const sortBy = () =>
    showActions('Sort by', [
      ...db.properties.flatMap((p) => [
        { label: `${p.name}, ascending`, onPress: () => put({ ...view, sort: { prop: p.id, dir: 'asc' } }) },
        { label: `${p.name}, descending`, onPress: () => put({ ...view, sort: { prop: p.id, dir: 'desc' } }) },
      ]),
      ...(view.sort ? [{ label: 'No sort', onPress: () => put({ ...view, sort: undefined }) }] : []),
    ]);

  const sortProp = view.sort && db.properties.find((p) => p.id === view.sort!.prop);
  return (
    <Screen title={db.title} back tabBar={false} right={<IconButton icon="ellipsis" label="Database actions" onPress={menu} />}>
      <ChipStrip value={view.id} options={db.views.map((v) => v.id)} labels={(v) => db.views.find((x) => x.id === v)?.name ?? ''} onChange={setViewId} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <Chip icon="sliders" label="Add filter" onPress={addFilter} />
        <Chip icon="sort" label={sortProp ? `Sort: ${sortProp.name} ${view.sort!.dir === 'asc' ? '↑' : '↓'}` : 'Sort'} onPress={sortBy} />
        {view.filters.map((f, i) => (
          <Chip key={i} icon="close" label={filterLabel(db, f)} a11y={`Remove filter ${filterLabel(db, f)}`} active onPress={() => put({ ...view, filters: view.filters.filter((_, j) => j !== i) })} />
        ))}
      </View>
      <T kind="footnote" color="muted">
        {rows.length === db.rows.length ? `${rows.length} row${rows.length === 1 ? '' : 's'}` : `${rows.length} of ${db.rows.length} rows`}
      </T>

      <View role="group" aria-label={db.title} style={{ flexDirection: 'row', borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
        {/* the first property stays put so every row stays identifiable while the rest scrolls */}
        <View style={{ borderRightWidth: 1, borderColor: t.line }}>
          <View style={{ backgroundColor: t.fill }}>
            <Header prop={db.properties[0]} db={db} view={view} put={put} />
          </View>
          {rows.map((r, i) => (
            <View key={r.id} style={{ borderTopWidth: 1, borderColor: t.line }}>
              <Cell db={db} row={r} prop={db.properties[0]} index={i} refs={refs} />
            </View>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          <View>
            <View style={{ flexDirection: 'row', backgroundColor: t.fill }}>
              {db.properties.slice(1).map((p) => (
                <Header key={p.id} prop={p} db={db} view={view} put={put} />
              ))}
              <Press accessibilityRole="button" accessibilityLabel="Add property" onPress={newProperty} style={{ width: 52, height: ROW, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={18} color={t.accent} />
              </Press>
            </View>
            {rows.map((r, i) => (
              <View key={r.id} style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.line }}>
                {db.properties.slice(1).map((p) => (
                  <Cell key={p.id} db={db} row={r} prop={p} index={i} refs={refs} />
                ))}
                <Press accessibilityRole="button" accessibilityLabel={`Delete row ${i + 1}`} onPress={() => run((w) => deleteRow(w, db.id, r.id))} style={{ width: 52, height: ROW, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="trash" size={16} color={t.textMuted} />
                </Press>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
      {!rows.length && <Empty>{db.rows.length ? 'No rows match this view.' : 'No rows yet.'}</Empty>}
      <Button label="Add row" icon="plus" kind="secondary" onPress={() => run((w) => void addRow(w, db.id))} />
    </Screen>
  );
}

function Header({ prop: p, db, view, put }: { prop: Property; db: Database; view: DbView; put: (v: DbView) => void }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${PROPERTY_LABEL[p.type]} column`}
      onPress={() =>
        showActions(`${p.name} · ${PROPERTY_LABEL[p.type]}${p.type === 'relation' ? ` to ${RELATION_LABEL[p.target ?? 'notes']}` : ''}`, [
          { label: 'Sort ascending', onPress: () => put({ ...view, sort: { prop: p.id, dir: 'asc' } }) },
          { label: 'Sort descending', onPress: () => put({ ...view, sort: { prop: p.id, dir: 'desc' } }) },
          ...(db.properties.length > 1
            ? [{ label: 'Delete property', destructive: true, onPress: () => confirmAction(`Delete ${p.name}?`, 'Its values in every row are removed.', 'Delete', () => run((w) => deleteProperty(w, db.id, p.id))) }]
            : []),
        ])
      }
      style={{ width: COL, height: ROW, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <T kind="footnote" style={{ fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
        {p.name}
      </T>
      <T kind="caption" color="muted" numberOfLines={1}>
        {PROPERTY_LABEL[p.type]}
      </T>
    </Press>
  );
}

function Chip({ icon, label, onPress, active, a11y }: { icon: 'sliders' | 'sort' | 'close'; label: string; onPress: () => void; active?: boolean; a11y?: string }) {
  const t = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: active ? t.soft : t.fill }}>
      <Icon name={icon} size={14} color={active ? t.accent : t.text} />
      <T kind="footnote" color={active ? 'accent' : undefined} style={{ fontWeight: '600' }}>
        {label}
      </T>
    </Press>
  );
}

function Cell({ db, row, prop, index, refs }: { db: Database; row: DbRow; prop: Property; index: number; refs: Pick<Workspace, 'notes' | 'tasks' | 'projects'> }) {
  const t = useTheme();
  const v = row.values[prop.id];
  const label = `${prop.name}, row ${index + 1}`;
  const set = (value: unknown) => run((w) => setCell(w, db.id, row.id, prop.id, value));
  const box = { width: COL, height: ROW, paddingHorizontal: 12, justifyContent: 'center' } as const;

  if (prop.type === 'text' || prop.type === 'number')
    return (
      <TextInput
        key={String(v ?? '')}
        aria-label={label}
        defaultValue={v === null || v === undefined ? '' : String(v)}
        keyboardType={prop.type === 'number' ? 'decimal-pad' : 'default'}
        onEndEditing={(e) => set(e.nativeEvent.text)}
        onBlur={(e) => set((e.target as unknown as { value?: string }).value ?? (e.nativeEvent as { text?: string }).text)}
        placeholder="Empty"
        placeholderTextColor={t.textMuted}
        style={[box, { color: t.text, fontSize: 16, textAlign: prop.type === 'number' ? 'right' : 'left' }]}
      />
    );
  if (prop.type === 'checkbox')
    return (
      <Press role="checkbox" aria-checked={v === true} accessibilityLabel={label} onPress={() => set(v !== true)} style={box}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: v ? t.primary : t.line, backgroundColor: v ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {v === true && <Icon name="check" size={14} color={t.onPrimary} />}
        </View>
      </Press>
    );

  const text = displayValue(refs, prop, v);
  const open = () => {
    if (prop.type === 'select')
      showActions(prop.name, [
        ...(prop.options ?? []).map((o) => ({ label: o, onPress: () => set(o) })),
        { label: 'New option…', onPress: () => promptText('New option', '', (o) => run((w) => setCell(w, db.id, row.id, prop.id, addOption(w, db.id, prop.id, o)))) },
        ...(v ? [{ label: 'Clear', destructive: true, onPress: () => set(null) }] : []),
      ]);
    else if (prop.type === 'date') promptText(`${prop.name} (YYYY-MM-DD)`, typeof v === 'string' ? v : '', (d) => set(d.trim()), 'YYYY-MM-DD');
    else if (prop.type === 'relation') {
      const target = prop.target ?? 'notes';
      const ids = Array.isArray(v) ? v : [];
      const list = (refs[target] as { id: string; deletedAt?: string }[]).filter((x) => !x.deletedAt).slice(0, 40);
      showActions(`Link ${RELATION_LABEL[target].toLowerCase()}`, [
        ...list.map((x) => ({ label: `${ids.includes(x.id) ? '✓ ' : ''}${relationTitle(refs, target, x.id)}`, onPress: () => set(ids.includes(x.id) ? ids.filter((i) => i !== x.id) : [...ids, x.id]) })),
        ...(ids.length ? [{ label: 'Remove all links', destructive: true, onPress: () => set([]) }] : []),
      ]);
    }
  };
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${label}: ${text || 'empty'}`} onPress={open} style={box}>
      {prop.type === 'select' && text ? (
        <View style={{ alignSelf: 'flex-start', backgroundColor: t.soft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
          <T kind="footnote" color="accent" style={{ fontWeight: '600' }} numberOfLines={1}>
            {text}
          </T>
        </View>
      ) : (
        <T kind="callout" color={text ? undefined : 'muted'} numberOfLines={1}>
          {text || 'Empty'}
        </T>
      )}
    </Press>
  );
}
