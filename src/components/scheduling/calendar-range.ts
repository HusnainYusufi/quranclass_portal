import { addDays, isDayKey, startOfDay, weekStartOf } from '@/components/teaching/dates';
import { CALENDAR_VIEWS, type CalendarView } from '@/lib/api/scheduling-shared';

/**
 * The days a calendar view shows and the instants to fetch, in the viewer's
 * zone. Days are `YYYY-MM-DD` keys; weeks start on Monday (ISO).
 */
export interface CalendarRange {
  view: CalendarView;
  /** The day the view is about (any day inside it). */
  anchor: string;
  /** Every day shown, in order; a month view pads to whole weeks. */
  days: string[];
  /** For month views: the month's own days (YYYY-MM). */
  month: string | null;
  previous: string;
  next: string;
  from: Date;
  to: Date;
}

export function parseView(value: string | undefined): CalendarView | null {
  return CALENDAR_VIEWS.find((view) => view === value) ?? null;
}

function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

function shiftMonth(day: string, months: number): string {
  const [y, m] = day.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 10);
}

export function calendarRange(
  view: CalendarView,
  requested: string | undefined,
  today: string,
  timeZone: string,
): CalendarRange {
  const anchor = isDayKey(requested) ? requested : today;
  let days: string[];
  let previous: string;
  let next: string;
  let month: string | null = null;
  if (view === 'day') {
    days = [anchor];
    previous = addDays(anchor, -1);
    next = addDays(anchor, 1);
  } else if (view === 'week') {
    const start = weekStartOf(anchor);
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    previous = addDays(start, -7);
    next = addDays(start, 7);
  } else {
    const first = monthStart(anchor);
    const last = addDays(shiftMonth(first, 1), -1);
    const gridStart = weekStartOf(first);
    const gridEnd = addDays(weekStartOf(last), 6);
    days = [];
    for (let day = gridStart; day <= gridEnd; day = addDays(day, 1)) days.push(day);
    previous = shiftMonth(first, -1);
    next = shiftMonth(first, 1);
    month = first.slice(0, 7);
  }
  const lastDay = days.at(-1) ?? anchor;
  return {
    view,
    anchor,
    days,
    month,
    previous,
    next,
    from: startOfDay(days[0] ?? anchor, timeZone),
    to: startOfDay(addDays(lastDay, 1), timeZone),
  };
}
