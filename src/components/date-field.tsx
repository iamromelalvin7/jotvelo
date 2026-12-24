import { useState } from 'react';
import { View } from 'react-native';

import { addDays, formatDate, todayLocal } from '@/domain/dates';
import type { LocalDate } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

import { MonthCalendar } from './calendar';
import { IconButton } from './forms';
import { Icon } from './icon';
import { Press } from './press';
import { T } from './ui';

/**
 * Date control: ‹ date › stepping, tap the date to open an inline month calendar.
 * `optional` adds a "No date" state (unscheduled tasks).
 */
export function DateField({ label, value, onChange, optional }: { label: string; value: LocalDate | ''; onChange: (d: LocalDate | '') => void; optional?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const base = value || todayLocal();
  return (
    <View style={{ gap: 6 }}>
      <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4 }}>
        {label}
      </T>
      <View style={{ backgroundColor: t.fill, borderRadius: radius.md, borderCurve: 'continuous', padding: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {value ? <IconButton icon="chevronLeft" label="Previous day" onPress={() => onChange(addDays(base, -1))} /> : <View style={{ width: 36 }} />}
          <Press aria-label={`${label}: ${value ? formatDate(value, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'No date'}. Change`} onPress={() => setOpen((o) => !o)} style={{ flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Icon name="calendar" size={16} color={t.accent} />
            <T kind="body" color={value ? 'text' : 'muted'}>
              {value ? formatDate(value, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'No date'}
            </T>
          </Press>
          {value ? <IconButton icon="chevronRight" label="Next day" onPress={() => onChange(addDays(base, 1))} /> : <View style={{ width: 36 }} />}
        </View>
        {open && (
          <View style={{ padding: 8, gap: 8 }}>
            <MonthCalendar
              selected={value || undefined}
              onSelect={(d) => {
                onChange(d);
                setOpen(false);
              }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Press onPress={() => (onChange(todayLocal()), setOpen(false))} style={{ padding: 8 }}>
                <T kind="callout" color="accent" style={{ fontWeight: '600' }}>
                  Today
                </T>
              </Press>
              {optional && (
                <Press onPress={() => (onChange(''), setOpen(false))} style={{ padding: 8 }}>
                  <T kind="callout" color="accent" style={{ fontWeight: '600' }}>
                    No date
                  </T>
                </Press>
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
