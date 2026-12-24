import { addDays, addMonthClamped, greetingFor, toLocalDate } from '@/domain/dates';

describe('local dates', () => {
  it('formats a Date as its local calendar day', () => {
    expect(toLocalDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toLocalDate(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // leap year
  });

  it('clamps monthly recurrence to the last day of shorter months', () => {
    expect(addMonthClamped('2026-01-31')).toBe('2026-02-28');
    expect(addMonthClamped('2028-01-31')).toBe('2028-02-29');
    expect(addMonthClamped('2026-03-31')).toBe('2026-04-30');
    expect(addMonthClamped('2026-12-15')).toBe('2027-01-15');
  });

  it('greets by time of day like the prototype', () => {
    expect(greetingFor(8)).toBe('morning');
    expect(greetingFor(12)).toBe('afternoon');
    expect(greetingFor(18)).toBe('evening');
  });
});
