import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

import { Glass } from './glass';
import { Icon } from './icon';
import { Press } from './press';
import { T } from './ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/today'));

/** iOS 26 style floating bar for full-screen editors: glass back capsule left, glass action group right. */
export function TopBar({ backLabel = 'Back', center, right, onBack = goBack }: { backLabel?: string; center?: ReactNode; right?: ReactNode; onBack?: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 12, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.bg }}>
      <Glass style={{ borderRadius: 22 }}>
        <Press role="button" aria-label={backLabel} pressedScale={0.94} onPress={onBack} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, height: 44, paddingLeft: 10, paddingRight: 14 }}>
          <Icon name="chevronLeft" size={20} color={t.accent} weight="semibold" />
          <T kind="body" color="accent" numberOfLines={1} style={{ maxWidth: 120 }}>
            {backLabel}
          </T>
        </Press>
      </Glass>
      <View style={{ flex: 1, alignItems: 'center' }}>{center}</View>
      {right && <Glass style={{ borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, height: 44 }}>{right}</Glass>}
    </View>
  );
}
