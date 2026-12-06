import type { DateTimeFormatOptions, useFormatter } from 'next-intl';

type Formatter = ReturnType<typeof useFormatter>;

/**
 * Date, time and money formatting in the viewer's own time zone, shared by
 * Server Components (getFormatter) and Client Components (useFormatter).
 * Money arrives in minor units (paisa).
 */
export function zoned(format: Formatter, timeZone: string) {
  const at = (iso: string | Date) => (typeof iso === 'string' ? new Date(iso) : iso);
  return {
    timeZone,
    dateTime: (iso: string | Date) =>
      format.dateTime(at(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone }),
    date: (iso: string | Date) => format.dateTime(at(iso), { dateStyle: 'medium', timeZone }),
    longDate: (iso: string | Date) =>
      format.dateTime(at(iso), { weekday: 'long', day: 'numeric', month: 'long', timeZone }),
    weekdayShort: (iso: string | Date) => format.dateTime(at(iso), { weekday: 'short', timeZone }),
    dayNumber: (iso: string | Date) => format.dateTime(at(iso), { day: 'numeric', timeZone }),
    monthShort: (iso: string | Date) => format.dateTime(at(iso), { month: 'short', timeZone }),
    time: (iso: string | Date) => format.dateTime(at(iso), { timeStyle: 'short', timeZone }),
    timeIn: (iso: string | Date, zone: string) =>
      format.dateTime(at(iso), { timeStyle: 'short', timeZone: zone }),
    relative: (iso: string | Date, now: Date) => format.relativeTime(at(iso), now),
    /** A wall-clock time from minutes after midnight (weekly class patterns). */
    clock: (minute: number) =>
      format.dateTime(new Date(Date.UTC(2024, 0, 1, 0, minute)), {
        timeStyle: 'short',
        timeZone: 'UTC',
      }),
    /** A calendar date (YYYY-MM-DD) as written, whatever the zone. */
    calendar: (date: string, options: DateTimeFormatOptions = { dateStyle: 'medium' }) =>
      format.dateTime(new Date(`${date}T12:00:00Z`), { ...options, timeZone: 'UTC' }),
    money: (minor: number, currency = 'PKR') =>
      format.number(minor / 100, {
        style: 'currency',
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
  };
}

export type Zoned = ReturnType<typeof zoned>;

/** "Asia/Karachi" → "Karachi". */
export function zoneLabel(timeZone: string): string {
  return timeZone.split('/').pop()?.replaceAll('_', ' ') ?? timeZone;
}

/** The calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function dateInZone(iso: string | Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(typeof iso === 'string' ? new Date(iso) : iso);
  return parts;
}

/** ISO weekday (1 = Monday … 7 = Sunday) and minutes from midnight of an instant in a zone. */
export function weekdayMinuteInZone(
  iso: string | Date,
  timeZone: string,
): { weekday: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(typeof iso === 'string' ? new Date(iso) : iso);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1;
  return { weekday, minute: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** The wall-clock "YYYY-MM-DDTHH:mm" of an instant in a zone, for datetime-local inputs. */
export function wallTimeInZone(iso: string | Date, timeZone: string): string {
  const { minute } = weekdayMinuteInZone(iso, timeZone);
  const hh = String(Math.floor(minute / 60)).padStart(2, '0');
  const mm = String(minute % 60).padStart(2, '0');
  return `${dateInZone(iso, timeZone)}T${hh}:${mm}`;
}
