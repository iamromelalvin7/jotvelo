import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { MonthCalendar } from '@/components/calendar';
import { ChipStrip, IconButton } from '@/components/forms';
import { Icon } from '@/components/icon';
import { MoodPicker, moodFaces } from '@/components/mood';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, SectionHeader, Separator, Surface, T } from '@/components/ui';
import { setMood } from '@/domain/actions';
import { formatDate, todayLocal } from '@/domain/dates';
import { entriesOn, journalGroups, journalStats, onThisDay, sortedEntries } from '@/domain/journal';
import { promptFor } from '@/domain/templates';
import { plain } from '@/domain/text';
import type { Entry } from '@/domain/types';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const TEMPLATES = [
  { key: 'Morning', label: 'Morning', icon: 'sun' },
  { key: 'Evening', label: 'Evening', icon: 'moon' },
  { key: 'Gratitude', label: 'Gratitude', icon: 'heart' },
  { key: 'Future', label: 'Future self', icon: 'sparkle' },
] as const;

export const newEntry = (params: { template?: string; date?: string } = {}) => router.push({ pathname: '/entry/[id]', params: { id: 'new', ...params } });
const openEntry = (id: string) => router.push({ pathname: '/entry/[id]', params: { id } });

export function JournalScreen() {
  const t = useTheme();
  const w = useWorkspace((x) => x);
  const today = todayLocal();
  const [group, setGroup] = useState('All');
  const [day, setDay] = useState<string | undefined>();
  const groups = useMemo(() => ['All', ...journalGroups(w)], [w]);
  const entries = useMemo(() => sortedEntries(w, group), [w, group]);
  const memories = useMemo(() => onThisDay(w, today), [w, today]);
  const stats = journalStats(w, today);
  const dates = useMemo(() => new Set(w.journal.map((e) => e.date)), [w]);

  const pickDay = (d: string) => {
    const list = entriesOn(w, d);
    if (list.length === 1) openEntry(list[0].id);
    else if (list.length === 0) newEntry({ date: d });
    else setDay(d);
  };

  return (
    <Screen
      title="Journal"
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon="lock" label="Locked entries" onPress={() => router.push({ pathname: '/locked', params: { kind: 'journal' } })} />
          <IconButton icon="plus" label="New entry" onPress={() => newEntry()} />
        </View>
      }>
      <View style={{ backgroundColor: t.soft, borderRadius: radius.xl, borderCurve: 'continuous', padding: 18, gap: 10 }}>
        <T kind="eyebrow" color="accent">
          Today’s prompt
        </T>
        <T kind="title2">{promptFor()}</T>
        <Press aria-label="Start writing" haptic="light" onPress={() => newEntry({ template: 'prompt' })} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.primary, borderRadius: radius.pill, paddingHorizontal: 18, height: 44 }}>
          <Icon name="pencil" size={16} color={t.onPrimary} />
          <T kind="callout" color={t.onPrimary} style={{ fontWeight: '600' }}>
            Start writing
          </T>
        </Press>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {TEMPLATES.map((x) => (
          <Press key={x.key} aria-label={`${x.label} template`} onPress={() => newEntry({ template: x.key })} style={{ flex: 1, minHeight: 78, backgroundColor: t.surface, borderRadius: radius.lg, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Icon name={x.icon} size={20} color={t.accent} />
            <T kind="caption" style={{ fontWeight: '600' }}>
              {x.label}
            </T>
          </Press>
        ))}
      </View>

      <Surface style={{ padding: 16 }}>
        <T kind="headline">How do you feel today?</T>
        <View style={{ marginTop: 12 }}>
          <MoodPicker value={w.moods[today]} onChange={(m) => setMood(today, m)} />
        </View>
      </Surface>

      {memories.length > 0 && (
        <View>
          <SectionHeader title="On this day" />
          <Surface>
            {memories.map((e, i) => (
              <View key={e.id}>
                <EntryRow entry={e} showYear />
                {i < memories.length - 1 && <Separator inset={16} />}
              </View>
            ))}
          </Surface>
        </View>
      )}

      <Surface style={{ padding: 16, gap: 12 }}>
        <MonthCalendar selected={day} onSelect={pickDay} marks={(d) => (dates.has(d) ? 1 : 0)} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat label="Entries" value={stats.total} />
          <Stat label="This month" value={stats.thisMonth} />
        </View>
        {day && entriesOn(w, day).length > 1 && (
          <View style={{ gap: 4 }}>
            <T kind="footnote" color="muted">
              {formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}
            </T>
            {entriesOn(w, day).map((e) => (
              <EntryRow key={e.id} entry={e} />
            ))}
          </View>
        )}
      </Surface>

      <View style={{ gap: 12 }}>
        <SectionHeader title="Entries" />
        {groups.length > 1 && <ChipStrip value={group} options={groups} onChange={setGroup} />}
        <Surface>
          {entries.length === 0 && <Empty>No entries yet. Start with today’s prompt.</Empty>}
          {entries.map((e, i) => (
            <View key={e.id}>
              <EntryRow entry={e} />
              {i < entries.length - 1 && <Separator inset={16} />}
            </View>
          ))}
        </Surface>
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.fill, borderRadius: radius.md, padding: 12 }}>
      <T kind="title2">{String(value)}</T>
      <T kind="caption" color="muted">
        {label}
      </T>
    </View>
  );
}

function EntryRow({ entry: e, showYear }: { entry: Entry; showYear?: boolean }) {
  return (
    <Press role="button" aria-label={e.title || 'Untitled entry'} pressedScale={0.99} onPress={() => openEntry(e.id)}>
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14, alignItems: 'flex-start' }}>
        <T kind="body" style={{ fontSize: 26, lineHeight: 32 }}>
          {moodFaces[e.mood] ?? moodFaces[2]}
        </T>
        <View style={{ flex: 1, gap: 2 }}>
          <T kind="headline" numberOfLines={1}>
            {e.title || 'Untitled entry'}
          </T>
          <T kind="callout" color="muted" numberOfLines={2}>
            {plain(e.body) || 'No text'}
          </T>
          <T kind="caption" color="muted">
            {formatDate(e.date, showYear ? { month: 'long', day: 'numeric', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' })}
            {e.group ? ` · ${e.group}` : ''}
          </T>
        </View>
      </View>
    </Press>
  );
}
