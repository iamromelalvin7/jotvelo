import type { ReactNode } from 'react';
import { ScrollView, Switch, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

import { Icon, type IconName } from './icon';
import { Press } from './press';
import { T } from './ui';

/** Text field: ≥16pt text so iOS never zooms, filled iOS-style background. */
export function Field({ label, error, style, multiline, ...rest }: TextInputProps & { label?: string; error?: string | null }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4 }}>
          {label}
        </T>
      )}
      <TextInput
        placeholderTextColor={t.textMuted}
        aria-label={label || rest.placeholder}
        multiline={multiline}
        {...rest}
        style={[
          {
            backgroundColor: t.fill,
            color: t.text,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 17,
            minHeight: multiline ? 96 : 48,
            textAlignVertical: multiline ? 'top' : 'center',
            borderWidth: error ? 1 : 0,
            borderColor: t.danger,
          },
          style,
        ]}
      />
      {error ? (
        <T kind="footnote" color={t.danger} style={{ marginLeft: 4 }}>
          {error}
        </T>
      ) : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'destructive' | 'plain';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.primary : kind === 'secondary' ? t.soft : kind === 'destructive' ? t.danger + '1A' : 'transparent';
  const fg = kind === 'primary' ? t.onPrimary : kind === 'destructive' ? t.danger : t.accent;
  return (
    <Press
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      haptic={kind === 'primary' ? 'light' : 'none'}
      onPress={onPress}
      style={[
        { minHeight: 50, borderRadius: radius.pill, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, opacity: disabled ? 0.45 : 1 },
        style,
      ]}>
      {icon && <Icon name={icon} size={18} color={fg} weight="semibold" />}
      <T kind="headline" color={fg}>
        {label}
      </T>
    </Press>
  );
}

/** iOS segmented control. */
export function Segmented<V extends string>({ value, options, onChange, labels }: { value: V; options: readonly V[]; onChange: (v: V) => void; labels?: Partial<Record<V, string>> }) {
  const t = useTheme();
  return (
    <View role="tablist" style={{ flexDirection: 'row', backgroundColor: t.fill, borderRadius: 12, padding: 3, gap: 2 }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Press
            key={o}
            role="tab"
            aria-selected={on}
            haptic="selection"
            pressedScale={0.97}
            onPress={() => onChange(o)}
            style={{
              flex: 1,
              minHeight: 34,
              borderRadius: 9,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? t.surface : 'transparent',
              boxShadow: on ? '0 1px 3px rgba(0,0,0,0.12)' : undefined,
            }}>
            <T kind="footnote" style={{ fontWeight: on ? '700' : '500' }}>
              {labels?.[o] ?? o}
            </T>
          </Press>
        );
      })}
    </View>
  );
}

/** Horizontally scrolling chip strip (folders, filters). */
export function ChipStrip<V extends string>({ value, options, onChange, labels, trailing }: { value: V; options: readonly V[]; onChange: (v: V) => void; labels?: (v: V) => string; trailing?: ReactNode }) {
  const t = useTheme();
  return (
    <ScrollView role="tablist" horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Press
            key={o}
            role="tab"
            aria-selected={on}
            haptic="selection"
            onPress={() => onChange(o)}
            style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? t.primary : t.surface, borderWidth: on ? 0 : 0.5, borderColor: t.line }}>
            <T kind="footnote" color={on ? t.onPrimary : 'text'} style={{ fontWeight: '600' }}>
              {labels ? labels(o) : o}
            </T>
          </Press>
        );
      })}
      {trailing}
    </ScrollView>
  );
}

/** Grouped list row (Settings-style). */
export function Row({
  icon,
  title,
  subtitle,
  value,
  onPress,
  right,
  destructive,
  chevron = !!onPress,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  destructive?: boolean;
  chevron?: boolean;
}) {
  const t = useTheme();
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52, paddingVertical: 8 }}>
      {icon && (
        <View style={{ width: 30, height: 30, borderRadius: 9, borderCurve: 'continuous', backgroundColor: destructive ? t.danger + '1A' : t.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={17} color={destructive ? t.danger : t.accent} />
        </View>
      )}
      <View style={{ flex: 1, gap: 1 }}>
        <T kind="body" color={destructive ? t.danger : 'text'} numberOfLines={1}>
          {title}
        </T>
        {subtitle && (
          <T kind="footnote" color="muted" numberOfLines={2}>
            {subtitle}
          </T>
        )}
      </View>
      {value && (
        <T kind="body" color="muted" numberOfLines={1}>
          {value}
        </T>
      )}
      {right}
      {chevron && <Icon name="chevronRight" size={14} color={t.textMuted} weight="semibold" />}
    </View>
  );
  return onPress ? (
    <Press role="button" aria-label={title} pressedScale={0.99} onPress={onPress}>
      {content}
    </Press>
  ) : (
    content
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useTheme();
  return <Switch aria-label={label} value={value} onValueChange={onChange} trackColor={{ true: t.accent, false: t.line }} />;
}

/** Small round icon button used in headers and toolbars. */
export function IconButton({ icon, label, onPress, active, size = 36 }: { icon: IconName; label: string; onPress: () => void; active?: boolean; size?: number }) {
  const t = useTheme();
  return (
    <Press
      role="button"
      aria-label={label}
      aria-pressed={active}
      pressedScale={0.88}
      hitSlop={4}
      onPress={onPress}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? t.soft : 'transparent' }}>
      <Icon name={icon} size={20} color={active ? t.accent : t.text} />
    </Press>
  );
}
