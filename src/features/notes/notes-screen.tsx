import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button, ChipStrip, Field, IconButton } from '@/components/forms';
import { Icon } from '@/components/icon';
import { confirmAction, notify, showActions, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, Separator, Surface, T } from '@/components/ui';
import { formatDate } from '@/domain/dates';
import { allTags, blankNote, archiveNote, filterNotes, markdownToHtml, MAX_IMPORT_BYTES, NOTE_PAGE_SIZE, openDailyNote, pinNote, purgeNote, restoreNote, tagList, trashNote, moveNote, type NoteSort } from '@/domain/notes';
import { plain } from '@/domain/text';
import type { Note } from '@/domain/types';
import { pickFile } from '@/lib/files';
import { getWorkspace, update, useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const openNote = (id: string) => router.push({ pathname: '/note/[id]', params: { id } });

/** The seven ways to start a note (prototype noteCreateMenu). Shared by Notes and Create. */
export function newNoteMenu(folder?: string) {
  showActions('New note', [
    { label: 'Blank note', onPress: () => router.push({ pathname: '/note/[id]', params: { id: 'new', folder } }) },
    { label: 'Daily note', onPress: () => openNote(openDailyNote()) },
    { label: 'From template', onPress: () => router.push('/templates') },
    {
      label: 'Voice note',
      onPress: () => {
        router.push({ pathname: '/note/[id]', params: { id: 'new', folder } });
        toast('Tap the mic on the keyboard to dictate');
      },
    },
    { label: 'Quick capture', onPress: () => router.push('/capture') },
    { label: 'Save web link', onPress: () => router.push({ pathname: '/capture', params: { mode: 'link' } }) },
    { label: 'Import text or Markdown', onPress: importTextNote },
  ]);
}

export async function importTextNote() {
  try {
    const f = await pickFile(['text/plain', 'text/markdown', '.md', '.markdown', '.txt']);
    if (!f) return;
    if (!/\.(txt|md|markdown)$/i.test(f.name)) return notify('Choose a .txt or .md file.');
    if (f.size > MAX_IMPORT_BYTES) return notify('File too large', 'Text imports can be up to 500 KB.');
    const text = await f.text();
    const n = blankNote(getWorkspace(), { title: f.name.replace(/\.(txt|md|markdown)$/i, ''), body: markdownToHtml(text) });
    await update((w) => {
      w.notes.unshift(n);
    });
    openNote(n.id);
  } catch (e) {
    notify('Import failed', e instanceof Error ? e.message : undefined);
  }
}

const SORTS: NoteSort[] = ['Recent', 'Oldest', 'Title'];

export function NotesScreen() {
  const t = useTheme();
  const w = useWorkspace((x) => x);
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState(params.filter || 'All');
  // A new ?filter= (e.g. the Inbox quick action) resets the filter; adjusting state during render avoids an extra pass.
  const [seenParam, setSeenParam] = useState(params.filter);
  if (params.filter !== seenParam) {
    setSeenParam(params.filter);
    if (params.filter) setFilter(params.filter);
  }
  const [query, setQuery] = useState('');
  const [grid, setGrid] = useState(false);
  const [sort, setSort] = useState<NoteSort>('Recent');
  const [limit, setLimit] = useState(NOTE_PAGE_SIZE);

  const tags = useMemo(
    () =>
      allTags(w)
        .slice(0, 8)
        .map((x) => '#' + x),
    [w],
  );
  const filters = ['All', 'Pinned', ...w.folders, ...tags, 'Archive', 'Trash'];
  const trash = filter === 'Trash';
  const list = useMemo(() => {
    if (!trash) return filterNotes(w, filter, query, sort);
    const q = query.trim().toLowerCase();
    return w.trash.filter((n) => !q || (n.title + ' ' + plain(n.body)).toLowerCase().includes(q));
  }, [w, filter, query, sort, trash]);
  const shown = list.slice(0, limit);

  const noteMenu = (n: Note) =>
    trash
      ? showActions(n.title || 'Untitled', [
          { label: 'Restore', onPress: () => (restoreNote(n.id), toast('Note restored')) },
          { label: 'Delete forever', destructive: true, onPress: () => confirmAction('Delete forever?', 'This note cannot be recovered.', 'Delete', () => purgeNote(n.id)) },
        ])
      : showActions(n.title || 'Untitled', [
          { label: n.pinned ? 'Unpin' : 'Pin', onPress: () => pinNote(n.id) },
          {
            label: 'Move to folder',
            onPress: () =>
              showActions(
                'Move to',
                w.folders.map((f) => ({ label: f, onPress: () => moveNote(n.id, f) })),
              ),
          },
          { label: n.archived ? 'Unarchive' : 'Archive', onPress: () => archiveNote(n.id) },
          {
            label: 'Move to Trash',
            destructive: true,
            onPress: () => {
              trashNote(n.id);
              toast('Moved to Trash', () => restoreNote(n.id));
            },
          },
        ]);

  return (
    <Screen
      title="Notes"
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon={grid ? 'layout' : 'grid'} label={grid ? 'Show as list' : 'Show as grid'} onPress={() => setGrid((g) => !g)} />
          <IconButton
            icon="sort"
            label={`Sort: ${sort}`}
            onPress={() =>
              showActions(
                'Sort by',
                SORTS.map((s) => ({ label: s === sort ? `${s} ✓` : s, onPress: () => setSort(s) })),
              )
            }
          />
          <IconButton icon="table" label="Databases" onPress={() => router.push('/databases')} />
          <IconButton icon="folder" label="Manage folders" onPress={() => router.push('/folders')} />
          <IconButton icon="lock" label="Locked notes" onPress={() => router.push({ pathname: '/locked', params: { kind: 'note' } })} />
        </View>
      }>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Field placeholder="Search notes" value={query} onChangeText={(q) => (setQuery(q), setLimit(NOTE_PAGE_SIZE))} returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false} />
        </View>
        <Press
          aria-label="New note"
          haptic="light"
          onPress={() => newNoteMenu(w.folders.includes(filter) ? filter : undefined)}
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" size={22} color={t.onPrimary} weight="semibold" />
        </Press>
      </View>
      <ChipStrip value={filter} options={filters} onChange={(f) => (setFilter(f), setLimit(NOTE_PAGE_SIZE))} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: -6 }}>
        <T kind="footnote" color="muted">
          {list.length} {list.length === 1 ? 'note' : 'notes'}
          {!trash ? ` · ${sort}` : ''}
        </T>
        {trash && w.trash.length > 0 && (
          <Press onPress={() => confirmAction('Empty Trash?', `${w.trash.length} notes will be deleted forever.`, 'Empty Trash', () => update((x) => void (x.trash = [])))}>
            <T kind="footnote" color={t.danger} style={{ fontWeight: '600' }}>
              Empty Trash
            </T>
          </Press>
        )}
      </View>
      {grid && shown.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {shown.map((n) => (
            <NoteCard key={n.id} note={n} project={w.projects.find((p) => p.id === n.project)?.title} onPress={() => (trash ? noteMenu(n) : openNote(n.id))} onLongPress={() => noteMenu(n)} />
          ))}
        </View>
      ) : (
        <Surface>
          {shown.length === 0 && <Empty>{query ? 'No notes match your search.' : trash ? 'Trash is empty.' : filter === 'Archive' ? 'No archived notes.' : 'No notes here yet. Tap + to write one.'}</Empty>}
          {shown.map((n, i) => (
            <View key={n.id}>
              <NoteRow note={n} project={w.projects.find((p) => p.id === n.project)?.title} onPress={() => (trash ? noteMenu(n) : openNote(n.id))} onLongPress={() => noteMenu(n)} />
              {i < shown.length - 1 && <Separator inset={16} />}
            </View>
          ))}
        </Surface>
      )}
      {list.length > shown.length && <Button kind="secondary" label={`Load more (${list.length - shown.length} remaining)`} onPress={() => setLimit((l) => l + NOTE_PAGE_SIZE)} />}
    </Screen>
  );
}

const tints: Record<string, [string, string]> = { sage: ['#5E8B6A', '#8FC39E'], sand: ['#B08A4A', '#E0BE7E'], rose: ['#B0607A', '#E59AB2'], blue: ['#3E6FB0', '#86B1EC'] };

function NoteCard({ note: n, project, onPress, onLongPress }: { note: Note; project?: string; onPress: () => void; onLongPress: () => void }) {
  const t = useTheme();
  const tint = n.color && tints[n.color] ? tints[n.color][t.scheme === 'dark' ? 1 : 0] : null;
  return (
    <Press
      aria-label={n.title || 'Untitled'}
      pressedScale={0.98}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      haptic="none"
      style={{ width: '48%', flexGrow: 1, minHeight: 150, backgroundColor: t.surface, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 6, borderTopWidth: tint ? 4 : 0, borderTopColor: tint ?? 'transparent' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <T kind="caption" color="accent" style={{ fontWeight: '600', flex: 1 }} numberOfLines={1}>
          {n.folder}
        </T>
        {n.pinned && <Icon name="pin" size={12} color={t.accent} />}
        {n.files.length > 0 && <Icon name="paperclip" size={12} color={t.textMuted} />}
      </View>
      <T kind="headline" numberOfLines={2}>
        {n.title || 'Untitled'}
      </T>
      <T kind="footnote" color="muted" numberOfLines={3} style={{ flex: 1 }}>
        {plain(n.body) || 'No additional text'}
      </T>
      <T kind="caption" color="muted" numberOfLines={1}>
        {[formatDate(n.deletedAt || n.date, { month: 'short', day: 'numeric' }), project].filter(Boolean).join(' · ')}
      </T>
    </Press>
  );
}

function NoteRow({ note: n, project, onPress, onLongPress }: { note: Note; project?: string; onPress: () => void; onLongPress: () => void }) {
  const t = useTheme();
  const tint = n.color && tints[n.color] ? tints[n.color][t.scheme === 'dark' ? 1 : 0] : null;
  const firstTag = tagList(n)[0];
  return (
    <Press role="button" aria-label={n.title || 'Untitled'} pressedScale={0.99} onPress={onPress} onLongPress={onLongPress} delayLongPress={350} haptic="none">
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
        {tint && <View style={{ width: 4, borderRadius: 2, backgroundColor: tint }} />}
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T kind="headline" numberOfLines={1} style={{ flex: 1 }}>
              {n.title || 'Untitled'}
            </T>
            {n.pinned && <Icon name="pin" size={14} color={t.accent} />}
            {n.files.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Icon name="paperclip" size={13} color={t.textMuted} />
                <T kind="caption" color="muted">
                  {n.files.length}
                </T>
              </View>
            )}
          </View>
          <T kind="callout" color="muted" numberOfLines={2}>
            {plain(n.body) || 'No additional text'}
          </T>
          <T kind="caption" color="muted" numberOfLines={1}>
            {[formatDate(n.deletedAt || n.date, { month: 'short', day: 'numeric' }), n.folder, firstTag && '#' + firstTag, project].filter(Boolean).join(' · ')}
          </T>
        </View>
      </View>
    </Press>
  );
}
