import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Press } from '@/components/press';
import { T } from '@/components/ui';
import { mix } from '@/theme/tokens';
import { useTheme } from '@/theme/theme';

type Props = { remaining: number; habitsDone: number; habitsTotal: number; timed: number; progress: number };

/** "Your day at a glance" — the prototype's one gradient moment, kept as the brand anchor. */
export function DaySummary({ remaining, habitsDone, habitsTotal, timed, progress }: Props) {
  const t = useTheme();
  const metrics = [
    { value: String(remaining), label: 'Tasks left', href: '/planner' },
    { value: `${habitsDone}/${habitsTotal}`, label: 'Habits done', href: '/habits' },
    { value: String(timed), label: 'Timed tasks', href: '/planner' },
  ] as const;
  return (
    <LinearGradient
      colors={[t.brandDeep, t.brand, mix(t.brand, t.brandLight, 0.7)]}
      locations={[0, 0.63, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 26, borderCurve: 'continuous', padding: 18, boxShadow: '0 8px 24px rgba(20,33,61,0.18)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T kind="headline" color="#fff">
          Your day at a glance
        </T>
        <Press
          accessibilityLabel="Open planner"
          onPress={() => router.navigate('/planner')}
          pressedScale={0.9}
          style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrowRight" size={15} color="#fff" weight="semibold" />
        </Press>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        {metrics.map((m) => (
          <Press key={m.label} onPress={() => router.navigate(m.href)} style={{ flex: 1 }} accessibilityLabel={`${m.value} ${m.label}`}>
            <T kind="body" color="#fff" style={{ fontSize: 30, lineHeight: 36, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
              {m.value}
            </T>
            <T kind="caption" color="#E8EEFC">
              {m.label}
            </T>
          </Press>
        ))}
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', marginTop: 16, overflow: 'hidden' }}>
        <View style={{ height: 4, width: `${progress}%`, borderRadius: 2, backgroundColor: t.brandLight }} />
      </View>
    </LinearGradient>
  );
}
