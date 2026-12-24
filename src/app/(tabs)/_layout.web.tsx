import { router } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Glass } from '@/components/glass';
import { Icon, type IconName } from '@/components/icon';
import { T } from '@/components/ui';
import { useTheme } from '@/theme/theme';

/**
 * Web preview of the iOS 26 tab bar: a floating Liquid Glass capsule inset from the edges,
 * content scrolling underneath. The native build uses the real system tab bar instead.
 */
const tabs: { name: string; href: '/today' | '/notes' | '/journal' | '/planner'; label: string; icon: IconName }[] = [
  { name: 'today', href: '/today', label: 'Today', icon: 'today' },
  { name: 'notes', href: '/notes', label: 'Notes', icon: 'note' },
  { name: 'journal', href: '/journal', label: 'Journal', icon: 'journal' },
  { name: 'planner', href: '/planner', label: 'Planner', icon: 'calendar' },
];

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'> & { label: string; icon: IconName };

function TabButton({ isFocused, label, icon, ref, ...props }: TabButtonProps) {
  const t = useTheme();
  const color = isFocused ? t.accent : t.text;
  return (
    <Pressable ref={ref} {...props} accessibilityLabel={label} style={{ flex: 1 }}>
      <View
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
          height: 54,
          borderRadius: 27,
          backgroundColor: isFocused ? (t.scheme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(20,33,61,0.06)') : 'transparent',
        }}>
        <Icon name={icon} size={22} color={color} />
        <T kind="caption" color={color} style={{ fontSize: 10, fontWeight: isFocused ? '700' : '500' }}>
          {label}
        </T>
      </View>
    </Pressable>
  );
}

function GlassTabBar({ children, ...props }: TabListProps) {
  return (
    <View {...props} style={{ position: 'absolute', left: 14, right: 14, bottom: 22 }}>
      <Glass style={{ flexDirection: 'row', borderRadius: 32, padding: 4 }}>{children}</Glass>
    </View>
  );
}

function CreateButton() {
  const t = useTheme();
  return (
    <Pressable role="button" aria-label="Create" onPress={() => router.push('/create')} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 54 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="plus" size={20} color={t.onPrimary} weight="bold" />
      </View>
    </Pressable>
  );
}

export default function WebTabs() {
  const trigger = (tab: (typeof tabs)[number]) => (
    <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
      <TabButton label={tab.label} icon={tab.icon} />
    </TabTrigger>
  );
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <GlassTabBar>
          {tabs.slice(0, 2).map(trigger)}
          <CreateButton />
          {tabs.slice(2).map(trigger)}
        </GlassTabBar>
      </TabList>
    </Tabs>
  );
}
