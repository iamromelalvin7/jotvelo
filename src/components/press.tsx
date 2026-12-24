import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type HapticKind = 'none' | 'light' | 'selection' | 'success';

function fire(kind: HapticKind) {
  if (Platform.OS !== 'ios' || kind === 'none') return;
  if (kind === 'selection') Haptics.selectionAsync();
  else if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/**
 * Tappable surface with instant press-down feedback (scale + dim on touch-down, not release)
 * and an optional haptic that fires on the same frame as the state change.
 */
export function Press({
  children,
  style,
  haptic = 'none',
  pressedScale = 0.97,
  onPress,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  haptic?: HapticKind;
  pressedScale?: number;
}) {
  return (
    <Pressable
      role="button"
      {...rest}
      onPress={(e) => {
        fire(haptic);
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && { transform: [{ scale: pressedScale }], opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}
