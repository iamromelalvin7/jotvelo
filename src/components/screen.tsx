import { router, Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Icon } from './icon';
import { Press } from './press';
import { T } from './ui';

/**
 * Scrolling screen body. On iOS the native stack header draws the large title (collapsing,
 * scroll-edge glass); on web there is no native header, so the title is drawn in content.
 */
export function Screen({
  title,
  back,
  right,
  children,
  tabBar = true,
  ...rest
}: ScrollViewProps & { title?: string; back?: boolean; right?: ReactNode; children: ReactNode; tabBar?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const web = Platform.OS === 'web';
  return (
    <ScrollView
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: t.bg }}
      {...rest}
      contentContainerStyle={[{ paddingHorizontal: space.lg, paddingTop: web ? insets.top + 12 : 8, paddingBottom: insets.bottom + (tabBar ? 120 : 40), gap: space.xl }, rest.contentContainerStyle]}>
      {!web && right ? <Stack.Screen options={{ headerRight: () => right }} /> : null}
      {web && (title || back) && (
        <View style={{ gap: 8 }}>
          {(back || right) && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 }}>
              {back ? (
                <Press aria-label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36 }}>
                  <Icon name="chevronLeft" size={20} color={t.accent} weight="semibold" />
                  <T kind="body" color="accent">
                    Back
                  </T>
                </Press>
              ) : (
                <View />
              )}
              {right}
            </View>
          )}
          {title && <T kind="largeTitle">{title}</T>}
        </View>
      )}
      {children}
    </ScrollView>
  );
}
