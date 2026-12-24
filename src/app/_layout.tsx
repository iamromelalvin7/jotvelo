import '@/theme/web-styles';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { StorageBanner } from '@/components/storage-banner';
import { createRepository } from '@/storage/repository';
import { initStore, useStorageStatus, useWorkspace } from '@/storage/store';
import { ThemeProvider, useTheme } from '@/theme/theme';

SplashScreen.preventAutoHideAsync();
const ready = initStore(createRepository());

function Navigation() {
  const t = useTheme();
  const base = t.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: t.accent, background: t.bg, card: t.surface, text: t.text, border: t.line },
  };

  useEffect(() => {
    ready.finally(() => SplashScreen.hideAsync());
  }, []);

  return (
    <NavThemeProvider value={navTheme}>
      <Stack screenOptions={{ contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="habits" options={{ title: 'Habits', headerLargeTitleEnabled: true, headerTransparent: true }} />
        <Stack.Screen name="settings" options={{ title: 'Settings', headerLargeTitleEnabled: true, headerTransparent: true }} />
        <Stack.Screen name="search" options={{ presentation: 'modal', title: 'Search' }} />
        <Stack.Screen
          name="create"
          options={{
            presentation: Platform.OS === 'web' ? 'transparentModal' : 'formSheet',
            animation: Platform.OS === 'web' ? 'fade' : undefined,
            title: 'Create',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            headerShown: false,
            contentStyle: { backgroundColor: Platform.OS === 'web' ? 'transparent' : t.surface },
          }}
        />
      </Stack>
      <StorageBanner />
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  const { phase } = useStorageStatus();
  const theme = useWorkspace((w) => w.theme);
  const accent = useWorkspace((w) => w.mobilePrefs.accent);
  return (
    <ThemeProvider preference={theme} accent={accent}>
      {phase === 'loading' ? null : <Navigation />}
    </ThemeProvider>
  );
}
