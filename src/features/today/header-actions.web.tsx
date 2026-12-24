import { router } from 'expo-router';
import { View } from 'react-native';

import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { Press } from '@/components/press';
import { T } from '@/components/ui';
import { toggleTheme } from '@/domain/prefs';
import { useWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';

const btn = { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' } as const;

/** Web preview stand-in for the native glass toolbar: one grouped glass capsule. */
export function HeaderActions() {
  const t = useTheme();
  const name = useWorkspace((w) => w.name);
  return (
    <View style={{ position: 'absolute', top: 10, right: 16, zIndex: 10 }}>
      <Glass style={{ flexDirection: 'row', borderRadius: 22, padding: 3, gap: 2 }}>
        <Press accessibilityLabel="Search workspace" onPress={() => router.push('/search')} style={btn}>
          <Icon name="search" size={19} color={t.text} />
        </Press>
        <Press accessibilityLabel="Switch color mode" onPress={() => toggleTheme(t.scheme)} style={btn}>
          <Icon name={t.scheme === 'dark' ? 'sun' : 'moon'} size={19} color={t.text} />
        </Press>
        <Press accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={btn}>
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
            <T kind="footnote" color="accent" style={{ fontWeight: '800' }}>
              {(name || 'J')[0].toUpperCase()}
            </T>
          </View>
        </Press>
      </Glass>
    </View>
  );
}
