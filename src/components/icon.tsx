import { SymbolView, type SymbolViewProps } from 'expo-symbols';

/** SF Symbol on iOS, Material Symbol on web/Android. One name table for the whole app. */
const names = {
  search: { ios: 'magnifyingglass', web: 'search' },
  moon: { ios: 'moon', web: 'dark_mode' },
  sun: { ios: 'sun.max', web: 'light_mode' },
  sliders: { ios: 'slider.horizontal.3', web: 'tune' },
  arrowRight: { ios: 'arrow.right', web: 'arrow_forward' },
  chevronRight: { ios: 'chevron.right', web: 'chevron_right' },
  plus: { ios: 'plus', web: 'add' },
  check: { ios: 'checkmark', web: 'check' },
  note: { ios: 'note.text', web: 'description' },
  journal: { ios: 'book.closed', web: 'menu_book' },
  task: { ios: 'checklist', web: 'checklist' },
  mic: { ios: 'mic', web: 'mic' },
  daily: { ios: 'calendar.day.timeline.left', web: 'today' },
  inbox: { ios: 'tray', web: 'inbox' },
  habit: { ios: 'chart.bar', web: 'bar_chart' },
  pencil: { ios: 'pencil', web: 'edit' },
  ellipsis: { ios: 'ellipsis', web: 'more_horiz' },
  pin: { ios: 'pin.fill', web: 'keep' },
  star: { ios: 'star', web: 'star' },
  close: { ios: 'xmark', web: 'close' },
  calendar: { ios: 'calendar', web: 'calendar_month' },
  lock: { ios: 'lock', web: 'lock' },
  gear: { ios: 'gearshape', web: 'settings' },
  today: { ios: 'sun.max', web: 'wb_sunny' },
} as const;

export type IconName = keyof typeof names;

export function Icon({
  name,
  size = 20,
  color,
  weight,
}: {
  name: IconName;
  size?: number;
  color: string;
  weight?: SymbolViewProps['weight'];
}) {
  const n = names[name];
  return (
    <SymbolView
      name={{ ios: n.ios, android: n.web, web: n.web } as SymbolViewProps['name']}
      size={size}
      tintColor={color}
      weight={weight}
      resizeMode="scaleAspectFit"
      style={{ width: size, height: size }}
    />
  );
}
