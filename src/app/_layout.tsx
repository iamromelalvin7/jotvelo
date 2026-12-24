import '@/theme/web-styles';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Shortcuts } from '@/components/shortcuts';
import { OverlayHost } from '@/components/overlays';
import { sheetOptions } from '@/components/sheet';
import { StorageBanner } from '@/components/storage-banner';
import { createRepository } from '@/storage/repository';
import { initStore, subscribe, useStorageStatus, useWorkspace } from '@/storage/store';
import { syncReminders } from '@/lib/reminders';
import { startSync } from '@/sync/controller';
import { ThemeProvider, useTheme } from '@/theme/theme';

SplashScreen.preventAutoHideAsync();
const ready = initStore(createRepository());

// Keep pending reminders in step with tasks and habits (debounced; replaces the prototype's 15 s poll).
let reminderTimer: ReturnType<typeof setTimeout> | undefined;
ready.then(() => {
  syncReminders().catch(() => undefined);
  startSync().catch(() => undefined);
  subscribe(() => {
    clearTimeout(reminderTimer);
    reminderTimer = setTimeout(() => syncReminders().catch(() => undefined), 1500);
  });
});

function Navigation() {
  const t = useTheme();
  const base = t.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: t.accent, background: t.bg, card: t.surface, text: t.text, border: t.line },
  };

  // Pushed full screens: native large title over a transparent bar on iOS; drawn in content on web.
  const page = {
    headerShown: Platform.OS !== 'web',
    headerLargeTitleEnabled: true,
    headerTransparent: true,
    headerShadowVisible: false,
    headerTintColor: t.accent,
    headerLargeTitleStyle: { fontFamily: 'Georgia', color: t.text },
    headerTitleStyle: { color: t.text },
  };

  useEffect(() => {
    ready.finally(() => SplashScreen.hideAsync());
  }, []);

  return (
    <NavThemeProvider value={navTheme}>
      <Stack screenOptions={{ contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="habits" options={{ ...page, title: 'Habits' }} />
        <Stack.Screen name="settings" options={{ ...page, title: 'Settings' }} />
        <Stack.Screen name="note/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="entry/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="locked" options={{ ...page, title: 'Locked' }} />
        <Stack.Screen name="databases" options={{ ...page, title: 'Databases' }} />
        <Stack.Screen name="database/[id]" options={{ ...page, title: '' }} />
        <Stack.Screen name="task/[id]" options={sheetOptions(t, [0.85, 1])} />
        <Stack.Screen name="habit/[id]" options={sheetOptions(t, [0.75, 1])} />
        <Stack.Screen name="onboarding" options={sheetOptions(t, [0.7, 1])} />
        <Stack.Screen name="project/[id]" options={{ ...page, title: '' }} />
        <Stack.Screen name="goal/[id]" options={{ ...page, title: '' }} />
        <Stack.Screen name="note-history/[id]" options={sheetOptions(t, [0.6, 1])} />
        <Stack.Screen name="folders" options={sheetOptions(t, [0.6, 1])} />
        <Stack.Screen name="templates" options={sheetOptions(t, [0.75, 1])} />
        <Stack.Screen name="capture" options={sheetOptions(t)} />
        <Stack.Screen name="search" options={{ ...page, title: 'Search', headerLargeTitleEnabled: false }} />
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
      <OverlayHost />
      <Shortcuts />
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
