import { router, Stack } from 'expo-router';

import { toggleTheme } from '@/domain/prefs';
import { useTheme } from '@/theme/theme';

/** iOS: native nav-bar toolbar items, drawn by the system in Liquid Glass. */
export function HeaderActions() {
  const t = useTheme();
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button icon="magnifyingglass" accessibilityLabel="Search workspace" onPress={() => router.push('/search')} />
      <Stack.Toolbar.Button
        icon={t.scheme === 'dark' ? 'sun.max' : 'moon'}
        accessibilityLabel="Switch color mode"
        onPress={() => toggleTheme(t.scheme)}
      />
      <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
    </Stack.Toolbar>
  );
}
