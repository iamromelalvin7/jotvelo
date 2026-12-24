import { View } from 'react-native';

import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

import { Press } from './press';
import { T } from './ui';

export const moodNames = ['Low', 'Meh', 'Okay', 'Good', 'Great'];
// Mood faces are the one place emoji are used: on iPhone they render in Apple's current emoji set.
export const moodFaces = ['😞', '😕', '😐', '😊', '😄'];

export function MoodPicker({ value, onChange, compact }: { value: number | undefined; onChange: (m: number) => void; compact?: boolean }) {
  const t = useTheme();
  return (
    <View role="radiogroup" aria-label="Mood" style={{ flexDirection: 'row', gap: compact ? 2 : 6 }}>
      {moodFaces.map((face, i) => {
        const selected = value === i;
        return (
          <Press
            key={face}
            haptic="selection"
            pressedScale={0.9}
            role="radio"
            aria-checked={selected}
            aria-selected={selected}
            aria-label={moodNames[i]}
            onPress={() => onChange(i)}
            style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: compact ? 4 : 8, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: selected ? t.soft : 'transparent' }}>
            <T kind="body" style={{ fontSize: compact ? 24 : 28, lineHeight: compact ? 30 : 34 }}>
              {face}
            </T>
            {!compact && (
              <T kind="caption" color={selected ? 'accent' : 'muted'} style={selected && { fontWeight: '700' }}>
                {moodNames[i]}
              </T>
            )}
          </Press>
        );
      })}
    </View>
  );
}
