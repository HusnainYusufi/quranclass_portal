/** Pure calendar-date helpers on YYYY-MM-DD strings (no time zone involved). */

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Every date from `first` to `last`, inclusive. */
export function dateRange(first: string, last: string): string[] {
  const out: string[] = [];
  for (let date = first; date <= last && out.length < 120; date = addDays(date, 1)) out.push(date);
  return out;
}

/** Noon UTC of a calendar date: safe to format as that date in any zone label. */
export function dateAsInstant(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

/** A Monday-based reference date for weekday names (2024-01-01 was a Monday). */
export function weekdayInstant(weekday: number): Date {
  return new Date(Date.UTC(2024, 0, weekday, 12));
}

export function minuteLabel(minute: number): { hour: number; minute: number } {
  return { hour: Math.floor(minute / 60), minute: minute % 60 };
}
