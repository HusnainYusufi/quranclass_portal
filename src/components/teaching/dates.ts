import { zonedLocalToIso } from '@/lib/time';

/**
 * Calendar arithmetic in the Ustad's own time zone. Days are `YYYY-MM-DD`
 * keys; weekdays are ISO (1 = Monday … 7 = Sunday), as the API uses them.
 */

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

export function isDayKey(value: string | undefined): value is string {
  return Boolean(value && DAY_KEY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)));
}

/** The calendar day of `instant` in `timeZone`. */
export function dayKeyOf(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isoWeekday(day: string): number {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

/** The Monday on or before `day`. */
export function weekStartOf(day: string): string {
  return addDays(day, 1 - isoWeekday(day));
}

/** Midnight at the start of `day` in `timeZone`, as an instant. */
export function startOfDay(day: string, timeZone: string): Date {
  return new Date(zonedLocalToIso(`${day}T00:00`, timeZone) ?? `${day}T00:00:00Z`);
}

/** A UTC date whose weekday and wall time stand for an ISO weekday and minute (format with timeZone UTC). */
export function weeklyAnchor(weekday: number, minute = 0): Date {
  // 1 January 2024 was a Monday.
  return new Date(Date.UTC(2024, 0, weekday, 0, minute));
}
