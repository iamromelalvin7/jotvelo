import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ChipStrip, Field, Segmented } from '@/components/forms';
import { habitIcons, Icon } from '@/components/icon';
import { confirmAction, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { closeSheet, Sheet } from '@/components/sheet';
import { T } from '@/components/ui';
import { blankHabit, deleteHabit, saveHabit } from '@/domain/habit-edit';
import { HABIT_CATEGORIES } from '@/domain/habits';
import type { Habit } from '@/domain/types';
import { getWorkspace } from '@/storage/store';
import { useTheme } from '@/theme/theme';

const TARGETS = ['1', '2', '3', '4', '5', '6', '7'] as const;

export default function HabitEditor() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = getWorkspace().habits.find((h) => h.id === id);
  const [h, setH] = useState<Habit>(() => existing ?? blankHabit());
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<Habit>) => (setH((x) => ({ ...x, ...p })), setError(null));
  return (
    <Sheet title={existing ? 'Edit habit' : 'New habit'} scroll>
      <Field label="Habit" placeholder="e.g. Read 10 pages" value={h.title} onChangeText={(title) => set({ title })} autoFocus={!existing} error={error} />
      <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
        Icon
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {habitIcons.map((ic) => {
          const on = h.icon === ic;
          return (
            <Press key={ic} role="radio" aria-checked={on} aria-label={`Icon ${ic}`} haptic="selection" onPress={() => set({ icon: ic })} style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primary : t.fill }}>
              <Icon name={ic} size={21} color={on ? t.onPrimary : t.accent} />
            </Press>
          );
        })}
      </View>
      <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
        Category
      </T>
      <ChipStrip value={h.category ?? 'Personal'} options={HABIT_CATEGORIES} onChange={(category) => set({ category })} />
      <T kind="footnote" color="muted" style={{ fontWeight: '600', marginLeft: 4, marginBottom: -6 }}>
        Days per week
      </T>
      <Segmented value={String(h.target || 7) as (typeof TARGETS)[number]} options={TARGETS} onChange={(v) => set({ target: Number(v) })} />
      <Field label="Reminder time (optional)" placeholder="07:30" value={h.time ?? ''} onChangeText={(time) => set({ time: time.replace(/[^\d:]/g, '').slice(0, 5) })} keyboardType="numbers-and-punctuation" />
      <Button
        label={existing ? 'Save' : 'Add habit'}
        onPress={() => {
          const err = saveHabit(h);
          if (err) return setError(err);
          toast(existing ? 'Habit updated' : 'Habit added');
          closeSheet();
        }}
      />
      {existing && <Button kind="destructive" label="Delete habit" onPress={() => confirmAction('Delete this habit?', 'Its check-in history will be removed.', 'Delete', () => (deleteHabit(h.id), closeSheet()))} />}
    </Sheet>
  );
}
