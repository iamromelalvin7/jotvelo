import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';

/**
 * Liquid Glass surface for the floating control layer only (buttons, toolbars, chips over content).
 * iOS 26: native UIGlassEffect. Older iOS / web: a frosted translucent fallback.
 */
export function Glass({
  children,
  style,
  interactive = false,
  tint,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
  tint?: string;
}) {
  const t = useTheme();
  if (Platform.OS === 'ios' && isLiquidGlassAvailable()) {
    return (
      <GlassView style={style} isInteractive={interactive} tintColor={tint} glassEffectStyle="regular">
        {children}
      </GlassView>
    );
  }
  const dark = t.scheme === 'dark';
  return (
    <View
      style={[
        {
          backgroundColor: tint ?? (dark ? 'rgba(29,43,69,0.84)' : 'rgba(255,255,255,0.86)'), // opaque enough to stay legible where backdrop blur is unsupported
          borderWidth: 0.5,
          borderColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.9)',
          boxShadow: dark ? '0 6px 20px rgba(0,0,0,0.35)' : '0 6px 22px rgba(20,33,61,0.10)',
        },
        Platform.OS === 'web' && ({ backdropFilter: 'blur(22px) saturate(180%)' } as ViewStyle),
        style,
      ]}>
      {children}
    </View>
  );
}
