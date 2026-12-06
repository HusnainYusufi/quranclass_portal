'use client';

import { CalendarSearchIcon, XIcon } from 'lucide-react';
import { useTranslations, type DateTimeFormatOptions } from 'next-intl';
import { useEffect, useState } from 'react';
import { freeSlotsAction } from '@/app/[locale]/app/(learner)/book/[teacherId]/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Skeleton } from '@/components/ui/skeleton';
import type { FreeSlots } from '@/lib/api/bookings';
import type { ActionResult } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useZoned } from '../use-zoned';
import { dateInZone, weekdayMinuteInZone, zoneLabel } from '../zoned-format';
import { dateRange } from './dates';

const WINDOW_DAYS = 14;
const LONG: DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
/** The API accepts requests up to 60 days ahead. */
const MAX_WINDOWS = 4;

interface SlotPickerProps {
  teacherId: string;
  teacherTimezone: string;
  viewerTimezone: string;
  durationMinutes: number;
  /** How many class times the package needs. */
  count: number;
  value: string[];
  onChange: (next: string[]) => void;
}

type Loaded = { key: string; result: ActionResult<FreeSlots> };

function partOfDay(minute: number): 'morning' | 'afternoon' | 'evening' {
  if (minute < 12 * 60) return 'morning';
  if (minute < 17 * 60) return 'afternoon';
  return 'evening';
}

/**
 * Exact class times for single, trial and custom packages: a two-week strip
 * of days, then that day's free times, grouped by part of the day. Times show
 * in the viewer's zone; the Ustad's own time is added when it differs.
 */
export function SlotPicker({
  teacherId,
  teacherTimezone,
  viewerTimezone,
  durationMinutes,
  count,
  value,
  onChange,
}: SlotPickerProps) {
  const t = useTranslations('learner.book');
  const problem = useProblemMessage();
  const z = useZoned(viewerTimezone);
  const [windows, setWindows] = useState(1);
  const [pages, setPages] = useState<Loaded[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const key = `${teacherId}:${durationMinutes}`;

  // Fetch each two-week window once; the first starts at the earliest bookable time.
  useEffect(() => {
    const loaded = pages.filter((page) => page.key.startsWith(`${key}#`));
    if (loaded.length >= windows) return;
    const previous = loaded.at(-1)?.result;
    const from = previous?.ok ? previous.data.to : undefined;
    if (loaded.length > 0 && !from) return;
    let live = true;
    const to = from
      ? new Date(Date.parse(from) + WINDOW_DAYS * 86_400_000).toISOString()
      : undefined;
    void freeSlotsAction({ teacherId, duration: durationMinutes, from, to }).then((result) => {
      if (live) setPages((current) => [...current, { key: `${key}#${loaded.length}`, result }]);
    });
    return () => {
      live = false;
    };
  }, [key, pages, windows, teacherId, durationMinutes]);

  const mine = pages.filter((page) => page.key.startsWith(`${key}#`));
  const failure = mine.find((page) => !page.result.ok)?.result;
  const loading = mine.length < windows && !failure;
  // The React Compiler memoizes these derived values.
  const slots = mine.flatMap((page) => (page.result.ok ? page.result.data.slots : []));
  const byDay = new Map<string, string[]>();
  for (const slot of slots) {
    const date = dateInZone(slot, viewerTimezone);
    byDay.set(date, [...(byDay.get(date) ?? []), slot]);
  }
  const dayKeys = [...byDay.keys()].sort();
  const firstDay = dayKeys[0];
  const lastDay = dayKeys.at(-1);
  const days = firstDay && lastDay ? dateRange(firstDay, lastDay) : [];
  const activeDay = day && byDay.has(day) ? day : (days.find((d) => byDay.has(d)) ?? null);
  const daySlots = activeDay ? (byDay.get(activeDay) ?? []) : [];
  const full = value.length >= count;
  const showUstadTime = teacherTimezone !== viewerTimezone;

  const toggle = (slot: string) => {
    if (value.includes(slot)) onChange(value.filter((v) => v !== slot));
    else if (count === 1) onChange([slot]);
    else if (!full) onChange([...value, slot].sort());
  };

  if (failure && !failure.ok) {
    return (
      <p role="alert" className="text-body-sm text-danger">
        {problem(failure.error)}
      </p>
    );
  }

  const groups = (['morning', 'afternoon', 'evening'] as const)
    .map((part) => ({
      part,
      items: daySlots.filter(
        (slot) => partOfDay(weekdayMinuteInZone(slot, viewerTimezone).minute) === part,
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="space-y-md">
      <p className="text-body-sm text-ink-3">{t('timesIn', { zone: zoneLabel(viewerTimezone) })}</p>

      {loading && days.length === 0 ? (
        <div className="space-y-sm" aria-hidden="true">
          <div className="flex gap-xs overflow-hidden">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="block h-18 w-14 shrink-0 rounded-lg" />
            ))}
          </div>
          <Skeleton className="block h-24 rounded-lg" />
        </div>
      ) : days.length === 0 ? (
        <div className="flex items-start gap-sm rounded-lg border border-dashed border-rule-strong p-md text-body-sm text-ink-2">
          <CalendarSearchIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-3" />
          <p>{t('noSlots')}</p>
        </div>
      ) : (
        <>
          <div
            role="radiogroup"
            aria-label={t('chooseDay')}
            className="-mx-1 flex gap-xs overflow-x-auto px-1 pb-1"
          >
            {days.map((date) => {
              const available = byDay.get(date)?.length ?? 0;
              const chosen = value.some((slot) => dateInZone(slot, viewerTimezone) === date);
              return (
                <button
                  key={date}
                  type="button"
                  role="radio"
                  aria-checked={activeDay === date}
                  disabled={available === 0}
                  onClick={() => setDay(date)}
                  aria-label={t('dayOption', { date: z.calendar(date, LONG), count: available })}
                  className={cn(
                    'relative flex w-15 shrink-0 flex-col items-center gap-0.5 rounded-lg border px-1 py-2 transition-colors duration-[250ms]',
                    'disabled:cursor-not-allowed disabled:border-transparent disabled:opacity-35',
                    activeDay === date
                      ? 'border-green bg-green text-on-green'
                      : 'border-rule bg-paper-raised text-ink-1 hover:border-ink-3',
                  )}
                >
                  <span className="text-label">{z.calendar(date, { weekday: 'short' })}</span>
                  <span className="headline tabular text-h3">
                    {z.calendar(date, { day: 'numeric' })}
                  </span>
                  <span
                    className={cn(
                      'text-label',
                      activeDay === date ? 'text-on-green/80' : 'text-ink-3',
                    )}
                  >
                    {z.calendar(date, { month: 'short' })}
                  </span>
                  {chosen && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute -top-1 size-2 rotate-45',
                        activeDay === date ? 'bg-gold' : 'bg-green',
                      )}
                    />
                  )}
                </button>
              );
            })}
            {windows < MAX_WINDOWS && (
              <button
                type="button"
                onClick={() => setWindows((w) => w + 1)}
                disabled={loading}
                className="flex w-24 shrink-0 items-center justify-center rounded-lg border border-dashed border-rule-strong px-2 text-center text-body-sm text-ink-2 hover:border-ink-3 disabled:opacity-50"
              >
                {loading ? t('loadingLater') : t('laterDates')}
              </button>
            )}
          </div>

          {activeDay && (
            <div className="space-y-sm">
              <h4 className="text-body font-medium text-ink-1">{z.calendar(activeDay, LONG)}</h4>
              {groups.map((group) => (
                <div key={group.part} className="space-y-xs">
                  <p className="label-caps text-ink-3">{t(`part.${group.part}`)}</p>
                  <ul className="flex flex-wrap gap-xs">
                    {group.items.map((slot) => {
                      const selected = value.includes(slot);
                      return (
                        <li key={slot}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            disabled={!selected && full && count > 1}
                            onClick={() => toggle(slot)}
                            className={cn(
                              'flex min-h-11 min-w-20 flex-col items-center justify-center rounded-md border px-3 py-1 tabular transition-colors duration-[250ms]',
                              'disabled:cursor-not-allowed disabled:opacity-40',
                              selected
                                ? 'border-green bg-green-tint font-medium text-green'
                                : 'border-rule-strong text-ink-1 hover:border-green',
                            )}
                          >
                            <span className="text-body-sm">{z.time(slot)}</span>
                            {showUstadTime && (
                              <span className="text-label text-ink-3">
                                {t('ustadTime', { time: z.timeIn(slot, teacherTimezone) })}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {count > 1 && (
        <p className="text-body-sm text-ink-2" aria-live="polite">
          {t('chosenOf', { chosen: value.length, count })}
        </p>
      )}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-xs" aria-label={t('chosenTimes')}>
          {value.map((slot) => (
            <li key={slot}>
              <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-paper-sunken ps-3 pe-1 text-body-sm text-ink-1">
                {z.dateTime(slot)}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v !== slot))}
                  aria-label={t('removeTime', { time: z.dateTime(slot) })}
                  className="grid size-7 place-items-center rounded-full text-ink-3 hover:bg-paper hover:text-ink-1"
                >
                  <XIcon aria-hidden="true" className="size-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
