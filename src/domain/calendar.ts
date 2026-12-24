import { addDays, fromLocalDate, toLocalDate } from './dates';
import type { LocalDate } from './types';

/** Monday-first month grid: 6 rows × 7 days, `inMonth` false for leading/trailing days. */
export function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = addDays(toLocalDate(first), -offset);
  return Array.from({ length: 42 }, (_, i) => {
    const date = addDays(start, i);
    return { date, day: Number(date.slice(8)), inMonth: Number(date.slice(5, 7)) === month + 1 };
  });
}

/** Monday of the week containing `date`. */
export function weekStart(date: LocalDate) {
  const d = fromLocalDate(date);
  return addDays(date, -((d.getDay() + 6) % 7));
}

export const weekDays = (date: LocalDate) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));

export const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function shiftMonth(year: number, month: number, by: number) {
  const m = month + by;
  return { year: year + Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
}

export const monthLabel = (year: number, month: number) => new Date(year, month, 1, 12).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
