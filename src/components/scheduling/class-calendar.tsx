import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { StatusPill } from '@/components/teaching/class-list';
import { dayKeyOf } from '@/components/teaching/dates';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import type { SessionStatus } from '@/lib/api/classes';
import { CALENDAR_VIEWS, type CalendarView } from '@/lib/api/scheduling-shared';
import { cn } from '@/lib/utils';
import type { CalendarRange } from './calendar-range';

export interface CalendarItem {
  id: string;
  startsAt: string;
  endsAt: string;
  status: SessionStatus;
  /** The other person: the learner for an Ustad, the Ustad (and child) for a family. */
  title: string;
  href: string;
}

const MONTH_CELL_ITEMS = 3;

/**
 * Classes by day, week or month (PRD §8, §30), in the viewer's zone. Wide
 * screens get columns or a month grid; phones get an agenda of the days that
 * have classes. Views and dates live in the URL, so every view is linkable.
 */
export async function ClassCalendar({
  items,
  range,
  today,
  timeZone,
  basePath,
}: {
  items: CalendarItem[];
  range: CalendarRange;
  today: string;
  timeZone: string;
  /** The page's own path; the calendar adds `view` and `date`. */
  basePath: string;
}) {
  const t = await getTranslations('scheduling.calendar');
  const tStatus = await getTranslations('classEnums.status');
  const format = await getFormatter();
  const href = (view: CalendarView, date: string) => `${basePath}?view=${view}&date=${date}`;

  const byDay = new Map<string, CalendarItem[]>(range.days.map((day) => [day, []]));
  for (const item of items) {
    byDay.get(dayKeyOf(new Date(item.startsAt), timeZone))?.push(item);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const shown = range.month
    ? items.filter((item) => dayKeyOf(new Date(item.startsAt), timeZone).startsWith(range.month!))
    : items;

  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone });
  const dayLabel = (day: string, style: 'short' | 'long') =>
    format.dateTime(new Date(`${day}T12:00:00Z`), {
      weekday: style,
      day: 'numeric',
      month: style === 'long' ? 'long' : 'short',
      timeZone: 'UTC',
    });
  const first = range.days[0] ?? range.anchor;
  const last = range.days.at(-1) ?? range.anchor;
  const label =
    range.view === 'day'
      ? format.dateTime(new Date(`${range.anchor}T12:00:00Z`), {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : range.view === 'month'
        ? format.dateTime(new Date(`${range.month}-15T12:00:00Z`), {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          })
        : format.dateTimeRange(new Date(`${first}T12:00:00Z`), new Date(`${last}T12:00:00Z`), {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          });

  const card = (item: CalendarItem, compact = false) => (
    <Link
      key={item.id}
      href={item.href}
      className={cn(
        'block rounded-lg border border-rule bg-paper text-body-sm transition-colors duration-[250ms] hover:border-green focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
        compact ? 'px-1.5 py-1' : 'p-xs',
        item.status === 'CANCELLED' && 'opacity-60',
      )}
    >
      <span className="block tabular font-medium text-ink-1">
        {time(item.startsAt)}
        {!compact && <>–{time(item.endsAt)}</>}
      </span>
      <span className="block truncate text-ink-2" dir="auto">
        {item.title}
      </span>
      {!compact && (
        <span className="mt-1 block">
          <StatusPill status={item.status} label={tStatus(item.status)} />
        </span>
      )}
    </Link>
  );

  const agenda = (
    <ol className="space-y-md">
      {range.days
        .filter((day) => (byDay.get(day)?.length ?? 0) > 0)
        .filter((day) => !range.month || day.startsWith(range.month))
        .map((day) => (
          <li key={day}>
            <h3
              className={cn(
                'mb-xs text-body-sm font-medium text-ink-2',
                day === today && 'text-green',
              )}
              aria-current={day === today ? 'date' : undefined}
            >
              {dayLabel(day, 'long')}
            </h3>
            <div className="grid gap-xs sm:grid-cols-2">{byDay.get(day)?.map((i) => card(i))}</div>
          </li>
        ))}
    </ol>
  );

  return (
    <section aria-labelledby="calendar-range" className="space-y-md">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <nav aria-label={t('viewNav')} className="flex rounded-lg border border-rule p-0.5">
          {CALENDAR_VIEWS.map((view) => (
            <Link
              key={view}
              href={href(view, range.anchor)}
              aria-current={view === range.view ? 'page' : undefined}
              className={cn(
                'min-h-9 rounded-md px-md py-1.5 text-body-sm transition-colors duration-[250ms]',
                view === range.view
                  ? 'bg-green text-on-green'
                  : 'text-ink-2 hover:bg-green-tint hover:text-ink-1',
              )}
            >
              {t(`views.${view}`)}
            </Link>
          ))}
        </nav>
        <nav aria-label={t('dateNav')} className="flex items-center gap-xs">
          <ButtonLink
            href={href(range.view, range.previous)}
            variant="outline"
            size="icon"
            aria-label={t(`previous.${range.view}`)}
          >
            <ChevronLeftIcon aria-hidden="true" className="rtl:rotate-180" />
          </ButtonLink>
          <ButtonLink href={href(range.view, today)} variant="ghost" size="sm">
            {t('today')}
          </ButtonLink>
          <ButtonLink
            href={href(range.view, range.next)}
            variant="outline"
            size="icon"
            aria-label={t(`next.${range.view}`)}
          >
            <ChevronRightIcon aria-hidden="true" className="rtl:rotate-180" />
          </ButtonLink>
        </nav>
      </div>
      <h2 id="calendar-range" className="tabular text-body text-ink-2" aria-live="polite">
        {label}
        <span className="text-ink-3"> · {t('count', { count: shown.length })}</span>
        <span className="block text-label text-ink-3">{t('timesIn', { zone: timeZone })}</span>
      </h2>

      {shown.length === 0 && (
        <p className="rounded-xl border border-dashed border-rule-strong p-md text-body-sm text-ink-3">
          {t(`empty.${range.view}`)}
        </p>
      )}

      {range.view === 'day' && shown.length > 0 && (
        <ol className="space-y-xs">
          {byDay.get(range.anchor)?.map((item) => (
            <li key={item.id}>{card(item)}</li>
          ))}
        </ol>
      )}

      {range.view === 'week' && (
        <>
          <ol className="hidden gap-xs lg:grid lg:grid-cols-7">
            {range.days.map((day) => (
              <li
                key={day}
                className={cn(
                  'min-h-40 rounded-xl border border-rule bg-paper-raised p-xs',
                  day === today && 'border-green ring-1 ring-green/30',
                )}
              >
                <h3
                  className={cn(
                    'mb-xs px-1 text-label text-ink-3',
                    day === today && 'font-medium text-green',
                  )}
                  aria-current={day === today ? 'date' : undefined}
                >
                  <Link href={href('day', day)} className="rounded-sm hover:text-green">
                    {dayLabel(day, 'short')}
                  </Link>
                </h3>
                <div className="space-y-xs">{byDay.get(day)?.map((item) => card(item))}</div>
              </li>
            ))}
          </ol>
          <div className="lg:hidden">{agenda}</div>
        </>
      )}

      {range.view === 'month' && (
        <>
          <div className="hidden lg:block">
            <ol className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-rule bg-rule">
              {range.days.slice(0, 7).map((day) => (
                <li
                  key={`head-${day}`}
                  aria-hidden="true"
                  className="bg-paper-sunken px-xs py-1 text-label text-ink-3"
                >
                  {format.dateTime(new Date(`${day}T12:00:00Z`), {
                    weekday: 'short',
                    timeZone: 'UTC',
                  })}
                </li>
              ))}
              {range.days.map((day) => {
                const list = byDay.get(day) ?? [];
                const outside = !day.startsWith(range.month ?? '');
                return (
                  <li
                    key={day}
                    className={cn(
                      'min-h-28 space-y-1 bg-paper-raised p-1.5',
                      outside && 'bg-paper',
                    )}
                  >
                    <Link
                      href={href('day', day)}
                      aria-label={dayLabel(day, 'long')}
                      aria-current={day === today ? 'date' : undefined}
                      className={cn(
                        'inline-grid size-7 place-items-center rounded-full tabular text-label',
                        day === today
                          ? 'bg-green text-on-green'
                          : outside
                            ? 'text-ink-3'
                            : 'text-ink-2 hover:bg-green-tint',
                      )}
                    >
                      {Number(day.slice(8))}
                    </Link>
                    {!outside && list.slice(0, MONTH_CELL_ITEMS).map((item) => card(item, true))}
                    {!outside && list.length > MONTH_CELL_ITEMS && (
                      <Link
                        href={href('day', day)}
                        className="block rounded-sm px-1 text-label text-green hover:underline"
                      >
                        {t('more', { count: list.length - MONTH_CELL_ITEMS })}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="lg:hidden">{agenda}</div>
        </>
      )}
    </section>
  );
}
