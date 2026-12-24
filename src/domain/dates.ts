import type { LocalDate } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date of a Date, as YYYY-MM-DD (never UTC). */
export function toLocalDate(d: Date): LocalDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayLocal = () => toLocalDate(new Date());

/** Parse at local noon so DST shifts never move the day. */
export const fromLocalDate = (date: LocalDate) => new Date(`${date}T12:00:00`);

export function addDays(date: LocalDate, n: number): LocalDate {
  const d = fromLocalDate(date);
  d.setDate(d.getDate() + n);
  return toLocalDate(d);
}

/** Same day next month, clamped to the month's last day (Jan 31 → Feb 28/29). */
export function addMonthClamped(date: LocalDate, n = 1): LocalDate {
  const d = fromLocalDate(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toLocalDate(d);
}

export function formatDate(date: LocalDate, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return fromLocalDate(date).toLocaleDateString('en-US', opts);
}

export function greetingFor(hour: number) {
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
}
