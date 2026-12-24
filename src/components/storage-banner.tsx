import { router } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStorageStatus } from '@/storage/store';
import { useTheme } from '@/theme/theme';

import { Glass } from './glass';
import { Press } from './press';
import { T } from './ui';

/**
 * Shown whenever saving or loading fails. Edits stay in memory (and are retried on the next
 * change); the banner points to Settings so the user can export a backup. Never silent.
 */
export function StorageBanner() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { saveError, loadError } = useStorageStatus();
  const message = loadError ? `Couldn't open your saved workspace: ${loadError}` : saveError ? `Not saved: ${saveError}` : null;
  if (!message) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + (Platform.OS === 'web' ? 60 : 52), left: 12, right: 12, zIndex: 50 }}>
      <Glass tint={t.scheme === 'dark' ? 'rgba(92,30,30,0.96)' : 'rgba(255,240,240,0.97)'} style={{ borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T kind="footnote" style={{ flex: 1 }} color={t.scheme === 'dark' ? '#fff' : t.danger}>
          {message} Your changes are kept while the app is open.
        </T>
        <Press onPress={() => router.push('/settings')} style={{ paddingHorizontal: 10, paddingVertical: 6 }}>
          <T kind="footnote" color="accent" style={{ fontWeight: '700' }}>
            Back up
          </T>
        </Press>
      </Glass>
    </View>
  );
}
