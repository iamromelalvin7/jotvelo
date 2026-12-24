import { addDays, todayLocal } from './dates';
import type { Habit } from './types';

/** Current daily streak, counting back from today (or yesterday if today isn't checked yet). */
export function currentStreak(h: Habit, today = todayLocal()) {
  const days = new Set(h.days);
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d) && n < 10000) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function bestStreak(h: Habit) {
  const dates = [...new Set(h.days)].sort();
  let best = 0;
  let count = 0;
  let prev = '';
  for (const d of dates) {
    count = prev && d === addDays(prev, 1) ? count + 1 : 1;
    best = Math.max(best, count);
    prev = d;
  }
  return best;
}

/** Check-ins in the last 7 days including today. */
export function weekCount(h: Habit, today = todayLocal()) {
  const from = addDays(today, -6);
  return h.days.filter((d) => d >= from && d <= today).length;
}

const EMOJI_ICON: [RegExp, string][] = [
  [/📖|📚|📕|📗|📘|📙/u, 'book'],
  [/💧|🚰|🥤|🫗/u, 'drop'],
  [/✍|📝|🖊|✏/u, 'pencil'],
  [/🏃|🚶|🚴|👟/u, 'run'],
  [/💪|🏋|🤸/u, 'dumbbell'],
  [/🧘|🌿|🌱|🍃|🥗|🍎/u, 'leaf'],
  [/😴|🌙|🛌|💤/u, 'moon'],
  [/❤|💖|🫶|💗/u, 'heart'],
  [/☕|🍵/u, 'coffee'],
  [/🎵|🎶|🎸|🎹|🎧/u, 'music'],
  [/💰|💵|🪙|🏦/u, 'wallet'],
  [/🔥/u, 'flame'],
  [/🎯/u, 'target'],
  [/☀|🌞|🌅/u, 'sun'],
  [/✅|✔/u, 'check'],
];
/** Map a prototype habit emoji to an SVG icon key. */
export function iconForEmoji(emoji?: string) {
  if (!emoji) return 'sparkle';
  return EMOJI_ICON.find(([re]) => re.test(emoji))?.[1] ?? 'sparkle';
}
