import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Theme } from '@/theme/tokens';
import { useTheme } from '@/theme/theme';

import { Icon } from './icon';
import { Press } from './press';
import { T } from './ui';

/** Stack options for a bottom sheet route: native formSheet on iOS, a faded transparent modal on web. */
export function sheetOptions(t: Theme, detents: 'fitToContents' | number[] = 'fitToContents') {
  const web = Platform.OS === 'web';
  return {
    presentation: web ? ('transparentModal' as const) : ('formSheet' as const),
    animation: web ? ('fade' as const) : undefined,
    sheetAllowedDetents: detents,
    sheetGrabberVisible: true,
    sheetCornerRadius: 30,
    headerShown: false,
    contentStyle: { backgroundColor: web ? 'transparent' : t.surface },
  };
}

export const closeSheet = () => (router.canGoBack() ? router.back() : router.replace('/today'));

/** Sheet body: title row with a round close button; on web also the dimmed backdrop and grabber. */
export function Sheet({ title, children, action, scroll = false }: { title: string; children: ReactNode; action?: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const web = Platform.OS === 'web';
  const body = (
    <View
      style={{
        backgroundColor: t.surface,
        paddingHorizontal: 18,
        paddingTop: web ? 10 : 22,
        paddingBottom: Math.max(insets.bottom, 18) + 6,
        borderTopLeftRadius: web ? 30 : 0,
        borderTopRightRadius: web ? 30 : 0,
        borderCurve: 'continuous',
        maxHeight: web ? '92%' : undefined,
        flexShrink: 1,
      }}>
      {web && <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: t.line, marginBottom: 12 }} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 12 }}>
        <T kind="title2" style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </T>
        {action}
        <Press aria-label="Close" pressedScale={0.9} onPress={closeSheet} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={13} color={t.textMuted} weight="bold" />
        </Press>
      </View>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 8 }} style={{ flexShrink: 1 }}>
          {children}
        </ScrollView>
      ) : (
        <View style={{ gap: 14 }}>{children}</View>
      )}
    </View>
  );
  if (!web) return <KeyboardAvoidingView behavior="padding">{body}</KeyboardAvoidingView>;
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,14,28,0.38)' }}>
      <Pressable aria-label="Dismiss" onPress={closeSheet} style={{ flex: 1 }} />
      {body}
    </View>
  );
}
