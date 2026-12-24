import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Icon } from './icon';
import { Press } from './press';

/** Round iOS-style completion control (Reminders-like), 44pt hit area. */
export function Check({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  const t = useTheme();
  return (
    <Press
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      haptic={done ? 'light' : 'success'}
      pressedScale={0.88}
      hitSlop={10}
      onPress={onToggle}
      style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          borderWidth: done ? 0 : 1.6,
          borderColor: t.textMuted,
          backgroundColor: done ? t.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {done && <Icon name="check" size={13} color={t.scheme === 'dark' ? '#101C36' : '#fff'} weight="bold" />}
      </View>
    </Press>
  );
}
