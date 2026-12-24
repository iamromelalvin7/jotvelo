import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Press } from '@/components/press';
import { openDailyNote } from '@/domain/notes';
import { T } from '@/components/ui';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** Create sheet — exactly Note, Journal entry, Task, Habit, Quick capture (spec §9.A). */
const tiles: { icon: IconName; label: string; hint: string; go: () => void }[] = [
  { icon: 'note', label: 'Note', hint: 'Start a blank note', go: () => router.replace({ pathname: '/note/[id]', params: { id: 'new' } }) },
  { icon: 'journal', label: 'Journal entry', hint: 'Reflect on your day', go: () => router.replace({ pathname: '/entry/[id]', params: { id: 'new' } }) },
  { icon: 'task', label: 'Task', hint: 'Plan something to do', go: () => router.replace({ pathname: '/task/[id]', params: { id: 'new' } }) },
  { icon: 'habit', label: 'Habit', hint: 'Build a routine', go: () => router.replace({ pathname: '/habit/[id]', params: { id: 'new' } }) },
];

/** On web there is no native formSheet, so mimic one: dimmed backdrop, sheet pinned to the bottom. */
function WebSheetFrame({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,14,28,0.38)' }}>
      <Pressable accessibilityLabel="Dismiss" onPress={() => router.back()} style={{ flex: 1 }} />
      {children}
    </View>
  );
}

export default function CreateSheet() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <WebSheetFrame>
      <View
        style={{
          backgroundColor: t.surface,
          paddingHorizontal: 18,
          paddingTop: Platform.OS === 'web' ? 10 : 22,
          paddingBottom: Math.max(insets.bottom, 18) + 6,
          borderTopLeftRadius: Platform.OS === 'web' ? 34 : 0,
          borderTopRightRadius: Platform.OS === 'web' ? 34 : 0,
          borderCurve: 'continuous',
        }}>
        {Platform.OS === 'web' && <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: t.line, marginBottom: 12 }} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <T kind="title2">Create</T>
          <Press
            accessibilityLabel="Close"
            pressedScale={0.9}
            onPress={() => router.back()}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={13} color={t.textMuted} weight="bold" />
          </Press>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {tiles.map((it) => (
            <Press
              key={it.label}
              aria-label={it.label}
              haptic="light"
              onPress={it.go}
              style={{ width: '48%', flexGrow: 1, padding: 14, gap: 10, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: t.bg }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, borderCurve: 'continuous', backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={it.icon} size={19} color={t.accent} />
              </View>
              <View>
                <T kind="headline">{it.label}</T>
                <T kind="caption" color="muted" numberOfLines={1}>
                  {it.hint}
                </T>
              </View>
            </Press>
          ))}
          <Press
            aria-label="Quick capture"
            haptic="light"
            onPress={() => router.replace('/capture')}
            style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: t.bg }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, borderCurve: 'continuous', backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="inbox" size={19} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T kind="headline">Quick capture</T>
              <T kind="caption" color="muted">
                Save a note or task to Inbox
              </T>
            </View>
          </Press>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {[
            { label: 'Daily note', icon: 'daily' as const, go: () => router.replace({ pathname: '/note/[id]', params: { id: openDailyNote() } }) },
            { label: 'Template', icon: 'grid' as const, go: () => router.replace('/templates') },
            { label: 'Web link', icon: 'link' as const, go: () => router.replace({ pathname: '/capture', params: { mode: 'link' } }) },
          ].map((x) => (
            <Press key={x.label} aria-label={x.label} onPress={x.go} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: radius.pill, backgroundColor: t.bg }}>
              <Icon name={x.icon} size={15} color={t.accent} />
              <T kind="footnote" style={{ fontWeight: '600' }}>
                {x.label}
              </T>
            </Press>
          ))}
        </View>
      </View>
    </WebSheetFrame>
  );
}
