import { useState } from 'react';
import { View } from 'react-native';

import { monthGrid, monthLabel, shiftMonth, WEEKDAY_LETTERS } from '@/domain/calendar';
import { todayLocal } from '@/domain/dates';
import type { LocalDate } from '@/domain/types';
import { useTheme } from '@/theme/theme';

import { IconButton } from './forms';
import { Press } from './press';
import { T } from './ui';

/** Monday-first month calendar. `marks` maps a date to a dot count (0 = none). */
export function MonthCalendar({ selected, onSelect, marks, initial }: { selected?: LocalDate; onSelect: (d: LocalDate) => void; marks?: (d: LocalDate) => number; initial?: LocalDate }) {
  const t = useTheme();
  const today = todayLocal();
  const start = initial || selected || today;
  const [ym, setYm] = useState({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) - 1 });
  const grid = monthGrid(ym.year, ym.month);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T kind="headline">{monthLabel(ym.year, ym.month)}</T>
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon="chevronLeft" label="Previous month" onPress={() => setYm(shiftMonth(ym.year, ym.month, -1))} />
          <IconButton icon="chevronRight" label="Next month" onPress={() => setYm(shiftMonth(ym.year, ym.month, 1))} />
        </View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAY_LETTERS.map((d, i) => (
          <T key={i} kind="caption" color="muted" style={{ flex: 1, textAlign: 'center', fontWeight: '600' }}>
            {d}
          </T>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {grid.map((c) => {
          const on = c.date === selected;
          const isToday = c.date === today;
          const n = marks?.(c.date) ?? 0;
          return (
            <Press
              key={c.date}
              role="button"
              aria-label={new Date(c.date + 'T12:00').toDateString() + (n ? `, ${n} items` : '')}
              aria-selected={on}
              haptic="selection"
              pressedScale={0.9}
              onPress={() => onSelect(c.date)}
              style={{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : isToday ? t.soft : 'transparent' }}>
                <T kind="callout" color={on ? t.onPrimary : c.inMonth ? (isToday ? 'accent' : 'text') : 'muted'} style={{ fontWeight: isToday || on ? '700' : '400', opacity: c.inMonth ? 1 : 0.45 }}>
                  {c.day}
                </T>
              </View>
              {n > 0 && <View style={{ position: 'absolute', bottom: 2, width: 5, height: 5, borderRadius: 3, backgroundColor: on ? t.accent : t.accent }} />}
            </Press>
          );
        })}
      </View>
    </View>
  );
}
