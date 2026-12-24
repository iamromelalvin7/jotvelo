import { router } from 'expo-router';
import { View } from 'react-native';

import { Check } from '@/components/check';
import { IconButton } from '@/components/forms';
import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { Screen } from '@/components/screen';
import { Empty, SectionHeader, Surface, T } from '@/components/ui';
import { toggleHabit } from '@/domain/actions';
import { formatDate, todayLocal } from '@/domain/dates';
import { bestStreak, currentStreak, habitStats, heatmap, weekCount } from '@/domain/habits';
import type { Habit } from '@/domain/types';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const editHabit = (id: string) => router.push({ pathname: '/habit/[id]', params: { id } });

export default function Habits() {
  const t = useTheme();
  const habits = useWorkspace((w) => w.habits);
  const today = todayLocal();
  const s = habitStats(habits, today);
  return (
    <Screen title="Habits" back tabBar={false} right={<IconButton icon="plus" label="New habit" onPress={() => editHabit('new')} />}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Metric label="Today" value={`${s.doneToday}/${s.total}`} />
        <Metric label="Check-ins this week" value={String(s.weekCheckIns)} />
        <Metric label="Best streak" value={`${s.best}d`} />
      </View>
      {habits.length === 0 && (
        <Surface>
          <Empty>Start with one small habit. Tap + to add it.</Empty>
        </Surface>
      )}
      {habits.length > 0 && <SectionHeader title="Your habits" />}
      {habits.map((h) => (
        <HabitCard key={h.id} h={h} today={today} accent={t.accent} />
      ))}
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.surface, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 2 }}>
      <T kind="title2">{value}</T>
      <T kind="caption" color="muted" numberOfLines={2}>
        {label}
      </T>
    </View>
  );
}

function HabitCard({ h, today }: { h: Habit; today: string; accent: string }) {
  const t = useTheme();
  const target = h.target || 7;
  const week = weekCount(h, today);
  const map = heatmap(h, today);
  return (
    <Surface role="group" aria-label={h.title} style={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, borderCurve: 'continuous', backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={(h.icon as IconName) || 'sparkle'} size={21} color={t.accent} />
        </View>
        <Press aria-label={`Edit ${h.title}`} onPress={() => editHabit(h.id)} style={{ flex: 1, gap: 1 }}>
          <T kind="headline" numberOfLines={1}>
            {h.title}
          </T>
          <T kind="caption" color="muted">
            {[h.category, h.time ? `reminder ${h.time}` : null].filter(Boolean).join(' · ')}
          </T>
        </Press>
        <Check done={h.days.includes(today)} label={`Check in ${h.title}`} onToggle={() => toggleHabit(h.id, today)} />
      </View>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T kind="footnote" color="muted">
            {week}/{target} this week
          </T>
          <T kind="footnote" color="muted">
            {currentStreak(h, today)} day streak · best {bestStreak(h)}
          </T>
        </View>
        <View style={{ height: 6, backgroundColor: t.fill, borderRadius: 3, overflow: 'hidden' }}>
          <View style={{ width: `${Math.min(100, (week / target) * 100)}%`, height: 6, backgroundColor: t.accent }} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }} aria-label="Last 35 days">
        {map.map((d) => (
          <Press
            key={d.date}
            role="checkbox"
            aria-checked={d.done}
            aria-label={`${formatDate(d.date, { weekday: 'long', month: 'long', day: 'numeric' })}${d.done ? ', checked in' : ''}`}
            haptic="selection"
            pressedScale={0.85}
            onPress={() => toggleHabit(h.id, d.date)}
            style={{ width: '13.2%', aspectRatio: 1, maxHeight: 34, borderRadius: 7, backgroundColor: d.done ? t.accent : t.fill, borderWidth: d.date === today ? 1.5 : 0, borderColor: t.accent }}
          />
        ))}
      </View>
    </Surface>
  );
}
