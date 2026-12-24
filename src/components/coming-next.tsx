import { ScrollView, View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { T } from './ui';

/** Temporary body for screens not built yet; keeps navigation testable. */
export function ComingNext({ what }: { what: string }) {
  const t = useTheme();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 20 }}>
      <View style={{ backgroundColor: t.surface, borderRadius: 26, borderCurve: 'continuous', padding: 20 }}>
        <T kind="callout" color="muted">{what} is being built next.</T>
      </View>
    </ScrollView>
  );
}
