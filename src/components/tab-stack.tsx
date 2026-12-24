import { Stack } from 'expo-router';

import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

/** Per-tab stack with a collapsing Georgia large title over a transparent (scroll-edge) bar. */
export function TabStack({ title, largeTitle = true }: { title: string; largeTitle?: boolean }) {
  const t = useTheme();
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: t.bg },
        headerTransparent: true,
        headerShadowVisible: false,
        headerTintColor: t.accent,
        headerLargeTitleStyle: { fontFamily: fonts.serif, color: t.text },
        headerTitleStyle: { color: t.text },
      }}>
      <Stack.Screen name="index" options={{ title, headerLargeTitleEnabled: largeTitle }} />
    </Stack>
  );
}
