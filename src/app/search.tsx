import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/forms';
import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, SectionHeader, Separator, Surface, T } from '@/components/ui';
import { formatDate } from '@/domain/dates';
import { groupHits, recentNotes, searchWorkspace, type Hit } from '@/domain/search';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';

const ICON: Record<Hit['kind'], IconName> = { note: 'note', journal: 'journal', task: 'task', habit: 'habit', goal: 'target', project: 'board' };

function open(h: Hit) {
  if (h.kind === 'note') router.push({ pathname: '/note/[id]', params: { id: h.id } });
  else if (h.kind === 'journal') router.push({ pathname: '/entry/[id]', params: { id: h.id } });
  else if (h.kind === 'task') router.push({ pathname: '/task/[id]', params: { id: h.id } });
  else if (h.kind === 'habit') router.push({ pathname: '/habit/[id]', params: { id: h.id } });
  else if (h.kind === 'goal') router.push({ pathname: '/goal/[id]', params: { id: h.id } });
  else router.push({ pathname: '/project/[id]', params: { id: h.id } });
}

/** One search across notes, journal, tasks, habits, goals and projects. Locked entries are never searched. */
export default function SearchScreen() {
  const w = useWorkspace((x) => x);
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const hits = useMemo(() => searchWorkspace(w, dq), [w, dq]);
  const groups = useMemo(() => groupHits(hits), [hits]);
  const recent = useMemo(() => recentNotes(w), [w]);
  return (
    <Screen title="Search" back tabBar={false}>
      <Field placeholder="Search everything" value={q} onChangeText={setQ} autoFocus returnKeyType="search" autoCorrect={false} clearButtonMode="while-editing" />
      {!!dq.trim() && hits.length === 0 && (
        <Surface>
          <Empty>No results for “{dq.trim()}”.</Empty>
        </Surface>
      )}
      {dq.trim()
        ? groups.map((g) => (
            <View key={g.kind}>
              <SectionHeader title={g.label} />
              <Surface>
                {g.hits.map((h, i) => (
                  <View key={h.kind + h.id}>
                    <HitRow h={h} />
                    {i < g.hits.length - 1 && <Separator inset={58} />}
                  </View>
                ))}
              </Surface>
            </View>
          ))
        : recent.length > 0 && (
            <View>
              <SectionHeader title="Recent notes" />
              <Surface>
                {recent.map((n, i) => (
                  <View key={n.id}>
                    <HitRow h={{ kind: 'note', id: n.id, title: n.title || 'Untitled', snippet: n.folder, date: n.date }} />
                    {i < recent.length - 1 && <Separator inset={58} />}
                  </View>
                ))}
              </Surface>
              <T kind="footnote" color="muted" style={{ marginTop: 8, marginLeft: 4 }}>
                Search notes, journal, tasks, projects, goals and habits. Locked entries are never searched.
              </T>
            </View>
          )}
    </Screen>
  );
}

function HitRow({ h }: { h: Hit }) {
  const t = useTheme();
  return (
    <Press aria-label={`${h.kind} ${h.title}`} pressedScale={0.99} onPress={() => open(h)} style={{ flexDirection: 'row', gap: 12, padding: 14, alignItems: 'flex-start' }}>
      <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={ICON[h.kind]} size={17} color={t.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="headline" numberOfLines={1}>
          {h.title}
        </T>
        <T kind="footnote" color="muted" numberOfLines={2}>
          {h.snippet}
        </T>
        {h.date && (
          <T kind="caption" color="muted">
            {formatDate(h.date, { month: 'short', day: 'numeric', year: 'numeric' })}
          </T>
        )}
      </View>
    </Press>
  );
}
