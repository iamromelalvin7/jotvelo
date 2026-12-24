import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Check } from '@/components/check';
import { Icon, type IconName } from '@/components/icon';
import { MoodPicker } from '@/components/mood';
import { Press } from '@/components/press';
import { Empty, SectionHeader, Separator, Surface, T } from '@/components/ui';
import { setMood, toggleHabit, toggleTask } from '@/domain/actions';
import { formatDate, greetingFor, todayLocal } from '@/domain/dates';
import { currentStreak, weekCount } from '@/domain/habits';
import { plain } from '@/domain/text';
import type { HomeSection, Note, Task, Workspace } from '@/domain/types';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

import { QUICK_ACTIONS, runQuickAction } from '../quick-actions';

import { DaySummary } from './day-summary';
import { HeaderActions } from './header-actions';

function latestNotes(w: Workspace): Note[] {
  const seen = new Set<string>();
  const opened = w.recentOpened.map((id) => w.notes.find((n) => n.id === id)).filter((n): n is Note => !!n);
  const byUpdate = w.notes.filter((n) => !n.archived).sort((a, b) => (b.updated || b.date).localeCompare(a.updated || a.date));
  return [...opened, ...byUpdate].filter((n) => !n.archived && !seen.has(n.id) && !!seen.add(n.id));
}

export function TodayScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const w = useWorkspace((x) => x);
  const today = todayLocal();

  const data = useMemo(() => {
    const ts = w.tasks.filter((x) => x.date === today);
    const remaining = ts.filter((x) => !x.done).length;
    return {
      ts,
      remaining,
      done: ts.length - remaining,
      habitsDone: w.habits.filter((h) => h.days.includes(today)).length,
      timed: ts.filter((x) => x.time && !x.done).length,
      recent: latestNotes(w).slice(0, 2),
    };
  }, [w, today]);

  const first = w.name.trim().split(' ')[0];
  const sections: Record<HomeSection, () => React.ReactNode> = {
    recent: () => <RecentNotes key="recent" notes={data.recent} compact={w.mobilePrefs.compact} />,
    tasks: () => <TodayTasks key="tasks" tasks={data.ts} />,
    reflection: () => <Reflection key="reflection" mood={w.moods[today]} today={today} />,
    habits: () => <DailyHabits key="habits" />,
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <HeaderActions />
      <ScrollView
        // Pull down from the top of Today to open search (the search button stays as the visible alternative).
        refreshControl={Platform.OS === 'web' ? undefined : <RefreshControl refreshing={false} onRefresh={() => router.push('/search')} title="Release to search" tintColor={t.textMuted} titleColor={t.textMuted} />}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingTop: 8,
          paddingBottom: insets.bottom + 110,
          gap: space.xxl - 4,
        }}>
        <View aria-label="Jotvelo" role="img" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, marginTop: Platform.OS === 'web' ? 6 : 0 }}>
          <View style={{ width: 30, height: 30, borderRadius: 8, borderCurve: 'continuous', backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
            <T kind="headline" color={t.onPrimary} style={{ fontFamily: 'Georgia', fontStyle: 'italic', fontWeight: '700', fontSize: 18 }}>
              j.
            </T>
          </View>
          <T kind="headline" style={{ fontSize: 21, fontWeight: '800', letterSpacing: -0.6 }}>
            Jotvelo
          </T>
        </View>
        <View style={{ gap: 6, marginTop: -space.xxl + 14 }}>
          <T kind="eyebrow" color="muted">
            {formatDate(today, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </T>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
            }}>
            <T kind="greeting" style={{ flex: 1 }}>
              Good {greetingFor(new Date().getHours())}
              {first ? `, ${first}` : ''}.
            </T>
            <Press
              accessibilityLabel="Customize dashboard"
              pressedScale={0.9}
              onPress={() => router.push('/settings')}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: t.surface,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name="sliders" size={18} color={t.text} />
            </Press>
          </View>
          <T kind="callout" color="muted">
            Make today count.
          </T>
        </View>

        <DaySummary remaining={data.remaining} habitsDone={data.habitsDone} habitsTotal={w.habits.length} timed={data.timed} progress={data.ts.length ? Math.round((data.done / data.ts.length) * 100) : 0} />

        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {w.mobilePrefs.quick.map((q) => {
              const m = QUICK_ACTIONS[q];
              return (
                <Press
                  key={q}
                  haptic="light"
                  onPress={() => runQuickAction(q)}
                  aria-label={m.label}
                  style={{
                    flex: 1,
                    minHeight: 84,
                    borderRadius: radius.lg,
                    borderCurve: 'continuous',
                    backgroundColor: t.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingHorizontal: 4,
                  }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      borderCurve: 'continuous',
                      backgroundColor: t.soft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Icon name={m.icon} size={18} color={t.accent} />
                  </View>
                  <T kind="footnote" style={{ fontWeight: '600' }} numberOfLines={1}>
                    {m.label}
                  </T>
                </Press>
              );
            })}
          </View>
          {!w.mobilePrefs.onboarded && (
            <Press
              onPress={() => router.push('/onboarding')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: t.soft,
                borderRadius: radius.md,
                borderCurve: 'continuous',
                paddingHorizontal: 14,
                paddingVertical: 11,
              }}>
              <T kind="footnote">Make Jotvelo yours</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <T kind="footnote" color="accent" style={{ fontWeight: '600' }}>
                  Set up
                </T>
                <Icon name="chevronRight" size={11} color={t.accent} weight="semibold" />
              </View>
            </Press>
          )}
        </View>

        {w.mobilePrefs.sections.filter((s) => !w.mobilePrefs.hidden.includes(s)).map((s) => sections[s]())}
      </ScrollView>
    </View>
  );
}

function RecentNotes({ notes, compact }: { notes: Note[]; compact: boolean }) {
  const t = useTheme();
  return (
    <View>
      <SectionHeader title="Recent notes" action="All notes" onAction={() => router.navigate('/notes')} />
      {notes.length ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {notes.map((n, i) => (
            <Press
              key={n.id}
              aria-label={n.title || 'Untitled'}
              onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })}
              style={{
                flex: 1,
                minHeight: compact ? 96 : 148,
                padding: 14,
                borderRadius: radius.lg,
                borderCurve: 'continuous',
                backgroundColor: i === 0 ? t.soft : t.gold, // prototype: .home-note-grid .note:nth-child(2){background:var(--gold)}
                gap: 6,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <T kind="caption" color="accent" style={{ fontWeight: '600' }}>
                  {n.folder}
                </T>
                {n.pinned && <Icon name="pin" size={10} color={t.accent} />}
              </View>
              <T kind="headline" numberOfLines={2}>
                {n.title || 'Untitled'}
              </T>
              {!compact && (
                <T kind="footnote" color="muted" numberOfLines={2}>
                  {plain(n.body) || 'Empty note'}
                </T>
              )}
              <View style={{ flex: 1 }} />
              <T kind="caption" color="muted">
                {formatDate(n.date)}
                {n.tags ? ` · #${n.tags.split(',')[0].trim()}` : ''}
              </T>
            </Press>
          ))}
        </View>
      ) : (
        <Surface>
          <Empty>Your notes will appear here.</Empty>
        </Surface>
      )}
    </View>
  );
}

function TodayTasks({ tasks }: { tasks: Task[] }) {
  const t = useTheme();
  return (
    <View>
      <SectionHeader title="Today's tasks" action="Planner" onAction={() => router.navigate('/planner')} />
      <Surface>
        {tasks.length === 0 && <Empty>No tasks scheduled today.</Empty>}
        {tasks.map((task) => (
          <View key={task.id}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingHorizontal: 16,
                minHeight: 58,
                paddingVertical: 10,
              }}>
              <Check done={task.done} label={`Complete ${task.title}`} onToggle={() => toggleTask(task.id)} />
              <View style={{ flex: 1 }}>
                <T kind="body" color={task.done ? 'muted' : 'text'} style={task.done && { textDecorationLine: 'line-through' }}>
                  {task.title}
                </T>
                <T kind="caption" color="muted">
                  {task.time ? `${task.time} · ` : ''}
                  {task.priority === 'High' ? 'High priority' : formatDate(task.date || todayLocal())}
                </T>
              </View>
            </View>
            <Separator inset={56} />
          </View>
        ))}
        <Press
          aria-label="Add a task"
          onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new' } })}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            paddingHorizontal: 16,
            minHeight: 50,
          }}>
          <View style={{ width: 26, alignItems: 'center' }}>
            <Icon name="plus" size={17} color={t.accent} weight="semibold" />
          </View>
          <T kind="body" color="accent">
            Add a task
          </T>
        </Press>
      </Surface>
    </View>
  );
}

function Reflection({ mood, today }: { mood?: number; today: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <SectionHeader title="Daily reflection" />
      <View
        style={{
          backgroundColor: t.soft,
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          padding: 18,
          gap: 4,
        }}>
        <T kind="title2">What made today meaningful?</T>
        <T kind="callout" color="muted">
          Take a moment for yourself.
        </T>
        <Press
          haptic="light"
          onPress={() =>
            router.push({
              pathname: '/entry/[id]',
              params: { id: 'new', template: 'prompt' },
            })
          }
          style={{
            alignSelf: 'flex-start',
            marginTop: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: t.primary,
            borderRadius: radius.pill,
            paddingHorizontal: 18,
            height: 44,
          }}>
          <Icon name="journal" size={17} color={t.onPrimary} />
          <T kind="callout" color={t.onPrimary} style={{ fontWeight: '600' }}>
            Write in journal
          </T>
        </Press>
      </View>
      <Surface style={{ padding: 16 }}>
        <T kind="headline">How do you feel?</T>
        <View style={{ marginTop: 12 }}>
          <MoodPicker value={mood} onChange={(i) => setMood(today, i)} />
        </View>
      </Surface>
    </View>
  );
}

function DailyHabits() {
  const t = useTheme();
  const habits = useWorkspace((w) => w.habits);
  const today = todayLocal();
  return (
    <View>
      <SectionHeader title="Daily habits" action="Habits" onAction={() => router.push('/habits')} />
      <Surface>
        {habits.length === 0 && <Empty>Start with one habit.</Empty>}
        {habits.map((h, i) => (
          <View key={h.id}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 16,
                minHeight: 64,
              }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  borderCurve: 'continuous',
                  backgroundColor: t.soft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon name={(h.icon as IconName) || 'sparkle'} size={20} color={t.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <T kind="headline">{h.title}</T>
                <T kind="caption" color="muted">
                  {weekCount(h)} / {h.target || 7} this week · {currentStreak(h)} day streak
                </T>
              </View>
              <Check done={h.days.includes(today)} label={`Check in ${h.title}`} onToggle={() => toggleHabit(h.id)} />
            </View>
            {i < habits.length - 1 && <Separator inset={66} />}
          </View>
        ))}
      </Surface>
    </View>
  );
}
