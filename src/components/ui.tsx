import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius, space, type as typeRamp } from '@/theme/tokens';

import { Icon } from './icon';
import { Press } from './press';

type TypeName = keyof typeof typeRamp;

export function T({
  kind = 'body',
  color,
  style,
  children,
  numberOfLines,
}: {
  kind?: TypeName;
  color?: 'text' | 'muted' | 'accent' | string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}) {
  const t = useTheme();
  const c = color === 'muted' ? t.textMuted : color === 'accent' ? t.accent : color && color !== 'text' ? color : t.text;
  return (
    <Text numberOfLines={numberOfLines} maxFontSizeMultiplier={1.6} style={[typeRamp[kind] as TextStyle, { color: c }, style]}>
      {children}
    </Text>
  );
}

/** Solid content surface (iOS inset-grouped style). Content never sits on glass. */
export function Surface({ children, style, ...rest }: ViewProps & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View {...rest} style={[{ backgroundColor: t.surface, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }, style]}>
      {children}
    </View>
  );
}

/** Hairline separator inset to the text column, like UITableView. */
export function Separator({ inset = 54 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: 0.5, backgroundColor: t.line, marginLeft: inset }} />;
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm + 2, paddingHorizontal: 4 }}>
      <T kind="section" style={{ fontFamily: undefined }}>
        {title}
      </T>
      {action && (
        <Press onPress={onAction} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 }}>
          <T kind="callout" color="accent" style={{ fontWeight: '600' }}>
            {action}
          </T>
          <Icon name="chevronRight" size={12} color={t.accent} weight="semibold" />
        </Press>
      )}
    </View>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <View style={{ paddingVertical: space.xl, paddingHorizontal: space.lg, alignItems: 'center' }}>
      <T kind="callout" color="muted" style={{ textAlign: 'center' }}>
        {children}
      </T>
    </View>
  );
}
