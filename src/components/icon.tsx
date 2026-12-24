import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

/**
 * Jotvelo's own SVG icon set (24-unit grid, round 1.8 strokes, SF-Symbols-like proportions).
 * Same drawing on iOS, Android and web. Emoji are used only for mood faces.
 */

type Shape = string | { d: string; fill: true };
const c = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const dot = (cx: number, cy: number, r = 1.4): Shape => ({ d: c(cx, cy, r), fill: true });
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;

const sun = [c(12, 12, 4), 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'];
const book = ['M6 18.5V5.5A2.5 2.5 0 0 1 8.5 3H19v14H8.5A2.5 2.5 0 0 0 6 19.5 2.5 2.5 0 0 0 8.5 22H19', 'M10 7.5h5'];
const calendar = [rr(3.5, 5, 17, 15.5, 3), 'M3.5 10h17M8 3v4M16 3v4'];

const shapes = {
  // navigation & chrome
  search: [c(10.5, 10.5, 6.5), 'M15.5 15.5 20.5 20.5'],
  moon: ['M20 14.6A8 8 0 1 1 9.4 4a6.4 6.4 0 0 0 10.6 10.6z'],
  sun,
  today: sun,
  sliders: ['M4 7h9M17 7h3M4 17h3M11 17h9', c(15, 7, 2), c(9, 17, 2)],
  arrowRight: ['M5 12h14M13 6l6 6-6 6'],
  arrowUp: ['M12 19V5M6 11l6-6 6 6'],
  arrowDown: ['M12 5v14M6 13l6 6 6-6'],
  chevronRight: ['M9.5 5.5 16 12l-6.5 6.5'],
  chevronLeft: ['M14.5 5.5 8 12l6.5 6.5'],
  chevronDown: ['M5.5 9.5 12 16l6.5-6.5'],
  chevronUp: ['M5.5 14.5 12 8l6.5 6.5'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  close: ['M6.5 6.5l11 11M17.5 6.5l-11 11'],
  ellipsis: [dot(6, 12, 1.6), dot(12, 12, 1.6), dot(18, 12, 1.6)],
  person: [c(12, 8, 4), 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  gear: [c(12, 12, 3), 'M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6', c(12, 12, 6.6)],
  share: ['M12 3.5v11M7.5 8 12 3.5 16.5 8', 'M8 11H6.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H16'],
  download: ['M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14'],
  upload: ['M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14'],
  copy: [rr(8.5, 8.5, 12, 12, 2.5), 'M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5'],
  sort: ['M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3'],
  // content types
  note: [rr(5, 3, 14, 18, 3), 'M9 8h6M9 12h6M9 16h3.5'],
  journal: book,
  book,
  task: ['M4 6.5 5.5 8 8 5.5M4 12.5 5.5 14 8 11.5M4 18.5 5.5 20 8 17.5M11.5 7h8.5M11.5 13h8.5M11.5 19h8.5'],
  mic: [rr(9, 3, 6, 11.5, 3), 'M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3'],
  daily: [...calendar, dot(12, 15.2, 1.5)],
  calendar,
  inbox: ['M3.5 13 6 5h12l2.5 8v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z', 'M3.5 13H8l1.5 2.5h5L16 13h4.5'],
  habit: ['M6 20v-5M12 20V9M18 20V4'],
  pencil: ['M4.5 19.5 5.5 15 15.6 4.9a2.1 2.1 0 0 1 3 3L8.5 18.5z', 'M13.5 7l3.5 3.5'],
  pin: ['M9 3.5h6l-1 5.5 3 3V14H7v-2l3-3z', 'M12 14v6.5'],
  star: ['M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z'],
  lock: [rr(5, 10.5, 14, 10, 2.8), 'M8 10.5V8a4 4 0 0 1 8 0v2.5'],
  unlock: [rr(5, 10.5, 14, 10, 2.8), 'M8 10.5V8a4 4 0 0 1 7.7-1.5'],
  shield: ['M12 3l7.5 3v5.5c0 4.7-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.8-7.5-9.5V6z'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', c(12, 12, 3)],
  trash: ['M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13M10 11v5M14 11v5'],
  archive: [rr(3, 4, 18, 4.5, 1.5), 'M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4'],
  restore: ['M4 12a8 8 0 1 0 2.4-5.7L4 8.5', 'M4 4v4.5h4.5'],
  folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  tag: ['M3.5 12V4.5a1 1 0 0 1 1-1H12l9 9-8.5 8.5z', dot(8, 8, 1.4)],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  globe: [c(12, 12, 8.5), 'M3.5 12h17M12 3.5c2.4 2.3 3.5 5.3 3.5 8.5s-1.1 6.2-3.5 8.5c-2.4-2.3-3.5-5.3-3.5-8.5s1.1-6.2 3.5-8.5z'],
  file: ['M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z', 'M14 3.5v5h5'],
  paperclip: ['M20 11.5 12.2 19.3a5 5 0 0 1-7.1-7.1l8-8a3.3 3.3 0 0 1 4.7 4.7l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.3-7.3'],
  image: [rr(3.5, 4.5, 17, 15, 3), c(9, 10, 1.7), 'M20.5 16l-5-5-9 8.5'],
  clock: [c(12, 12, 8.5), 'M12 7.5V12l3 2'],
  history: ['M4 12a8 8 0 1 0 2.4-5.7L4 8.5', 'M4 4v4.5h4.5M12 8v4l2.8 1.8'],
  grid: [rr(4, 4, 7, 7, 2), rr(13, 4, 7, 7, 2), rr(4, 13, 7, 7, 2), rr(13, 13, 7, 7, 2)],
  board: [rr(3.5, 4, 17, 16, 3), 'M9.5 4v16M15 4v16'],
  target: [c(12, 12, 8.5), c(12, 12, 4.8), dot(12, 12, 1.5)],
  flag: ['M5.5 21V4M5.5 4h11l-2 4 2 4h-11'],
  bell: ['M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 20.5a2 2 0 0 0 4 0'],
  repeat: ['M17 3l3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4'],
  flame: ['M12 21a6 6 0 0 0 6-6c0-4-3-6.5-4-10.5-2.5 2-3.2 4.3-3 6.5-1-.8-1.6-2-1.7-3.2C7.3 9.5 6 12 6 15a6 6 0 0 0 6 6z'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z'],
  play: [{ d: 'M8 5.5v13l10.5-6.5z', fill: true }],
  stop: [{ d: rr(6.5, 6.5, 11, 11, 2.5), fill: true }],
  layout: [rr(3.5, 4, 17, 16, 3), 'M3.5 9.5h17M10 9.5V20'],
  // habit icons
  drop: ['M12 3.5s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z'],
  heart: ['M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z'],
  leaf: ['M5 19c0-8.5 5-14 15-14 0 10-6 15-14 15', 'M5 19l7.5-7.5'],
  run: [c(14.5, 4.8, 1.8), 'M6 20.5l3.2-4.3 2.8 1.8 1-5 2.8 3h3M7.5 11l2.5-2.5 4 .8'],
  dumbbell: ['M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11'],
  coffee: ['M4 9.5h12v4.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M12 3.5v2.5'],
  music: ['M9 17.5V5.5l11-2v12', c(6.5, 17.5, 2.5), c(17.5, 15.5, 2.5)],
  wallet: [rr(3.5, 6, 17, 13.5, 3), 'M3.5 10h17M15.5 14.5h2'],
  // editor
  bold: ['M7 4.5h5.5a3.75 3.75 0 0 1 0 7.5H7zM7 12h6.5a3.75 3.75 0 0 1 0 7.5H7z'],
  italic: ['M10.5 4.5h7M6.5 19.5h7M14.5 4.5l-5 15'],
  underline: ['M7 4.5V11a5 5 0 0 0 10 0V4.5M5.5 20h13'],
  heading: ['M6 4.5v15M17 4.5v15M6 12h11'],
  bullets: [dot(5, 7), dot(5, 12), dot(5, 17), 'M9 7h11M9 12h11M9 17h11'],
  numbers: ['M10 7h10M10 12h10M10 17h10M4 5.6 5.4 4.8V9.2M3.9 14.2a1.4 1.4 0 0 1 2.6.7c0 1.1-2.6 1.7-2.6 3h2.8'],
  checkbox: [rr(3.5, 3.5, 17, 17, 4.5), 'M8 12.2l2.8 2.8L16 9.5'],
  quote: ['M5 11.5h4.5V17H5zM5 11.5C5 8 6.5 6 9.5 5.5M14 11.5h4.5V17H14zM14 11.5C14 8 15.5 6 18.5 5.5'],
  code: ['M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5'],
  table: [rr(3.5, 4.5, 17, 15, 2.5), 'M3.5 9.5h17M3.5 14.5h17M10 4.5v15'],
  divider: ['M3.5 12h17', 'M8 7.5h8M8 16.5h8'],
  toggle: ['M8 6.5 13.5 12 8 17.5M16 7v10'],
  undo: ['M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  redo: ['M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13'],
  text: ['M5 7V5h14v2M12 5v14M9 19h6'],
  keyboardDown: [rr(3, 4, 18, 11, 2.5), 'M7 8h.01M11 8h.01M15 8h.01M8 11.5h8M9.5 18.5 12 21l2.5-2.5'],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof shapes;
export const iconNames = Object.keys(shapes) as IconName[];

type Weight = 'ultraLight' | 'thin' | 'light' | 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy' | 'black';
const strokeFor = (w?: Weight) => (w === 'bold' || w === 'heavy' || w === 'black' ? 2.3 : w === 'semibold' || w === 'medium' ? 2.05 : w === 'light' || w === 'thin' || w === 'ultraLight' ? 1.5 : 1.8);

export const Icon = memo(function Icon({ name, size = 20, color, weight }: { name: IconName; size?: number; color: string; weight?: Weight }) {
  const sw = strokeFor(weight);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" pointerEvents="none">
      {(shapes[name] as Shape[]).map((s, i) =>
        typeof s === 'string' ? (
          <Path key={i} d={s} stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : (
          <Path key={i} d={s.d} fill={color} />
        ),
      )}
    </Svg>
  );
});

/** Icons a habit can use (replaces emoji). */
export const habitIcons = ['book', 'drop', 'pencil', 'run', 'dumbbell', 'leaf', 'moon', 'heart', 'coffee', 'music', 'wallet', 'sparkle', 'flame', 'target', 'sun', 'check'] as const satisfies readonly IconName[];
export type HabitIcon = (typeof habitIcons)[number];
