import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/forms';
import { Icon, type IconName } from '@/components/icon';
import { toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { Sheet } from '@/components/sheet';
import { T } from '@/components/ui';
import { applyFocus, FOCUS_LABELS, type Focus } from '@/domain/prefs';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const ICONS: Record<Focus, IconName> = { notes: 'note', journal: 'journal', planning: 'calendar', habits: 'habit' };

export default function Onboarding() {
  const t = useTheme();
  const [focus, setFocus] = useState<Focus[]>([]);
  const finish = async (f: Focus[]) => {
    await applyFocus(f);
    if (f.length) toast('Workspace set up');
    router.back();
  };
  return (
    <Sheet title="Make Jotvelo yours">
      <T kind="callout" color="muted">
        What will you use Jotvelo for? Your Today screen is arranged around your choices. You can change this any time in Settings.
      </T>
      <View style={{ gap: 10 }}>
        {(Object.keys(FOCUS_LABELS) as Focus[]).map((f) => {
          const on = focus.includes(f);
          return (
            <Press
              key={f}
              role="checkbox"
              aria-checked={on}
              aria-label={FOCUS_LABELS[f]}
              haptic="selection"
              onPress={() => setFocus((x) => (on ? x.filter((y) => y !== f) : [...x, f]))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: on ? t.soft : t.bg, borderWidth: 1.5, borderColor: on ? t.accent : 'transparent' }}>
              <Icon name={ICONS[f]} size={20} color={t.accent} />
              <T kind="headline" style={{ flex: 1 }}>
                {FOCUS_LABELS[f]}
              </T>
              {on && <Icon name="check" size={18} color={t.accent} weight="bold" />}
            </Press>
          );
        })}
      </View>
      <Button label="Set up workspace" disabled={!focus.length} onPress={() => finish(focus)} />
      <Button kind="plain" label="Skip" onPress={() => finish([])} />
    </Sheet>
  );
}
