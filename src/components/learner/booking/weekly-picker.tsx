'use client';

import { CalendarSearchIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { freeSlotsAction } from '@/app/[locale]/app/(learner)/book/[teacherId]/actions';
import { describedBy, Field } from '@/components/onboarding/field';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { FreeSlots, WeeklySlot } from '@/lib/api/bookings';
import type { ActionResult } from '@/lib/api/errors';
import { zonedLocalToIso } from '@/lib/time';
import { cn } from '@/lib/utils';
import { dateInZone, weekdayMinuteInZone, zoneLabel } from '../zoned-format';
import { addDays, weekdayInstant } from './dates';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const SPAN_DAYS = 14;

interface WeeklyPickerProps {
  teacherId: string;
  viewerTimezone: string;
  durationMinutes: number;
  sessionsPerWeek: number;
  /** Today in the viewer's zone (YYYY-MM-DD), from the server. */
  today: string;
  startDate: string;
  onStartDate: (date: string) => void;
  value: WeeklySlot[];
  onChange: (next: WeeklySlot[]) => void;
}

interface Combo {
  weekday: number;
  minute: number;
  /** Free in every week looked at, not just some. */
  steady: boolean;
}

/**
 * Monthly packages: a start date and a weekly pattern, one time per day. The
 * pattern is read from the Ustad's free times over the first two weeks; the
 * API checks the whole period when the request is sent.
 */
export function WeeklyPicker({
  teacherId,
  viewerTimezone,
  durationMinutes,
  sessionsPerWeek,
  today,
  startDate,
  onStartDate,
  value,
  onChange,
}: WeeklyPickerProps) {
  const t = useTranslations('learner.book');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [loaded, setLoaded] = useState<{ key: string; result: ActionResult<FreeSlots> } | null>(
    null,
  );
  const key = `${teacherId}:${durationMinutes}:${startDate}`;

  useEffect(() => {
    if (!startDate) return;
    const from = zonedLocalToIso(`${startDate}T00:00`, viewerTimezone);
    const to = zonedLocalToIso(`${addDays(startDate, SPAN_DAYS)}T00:00`, viewerTimezone);
    if (!from || !to) return;
    let live = true;
    void freeSlotsAction({ teacherId, duration: durationMinutes, from, to }).then((result) => {
      if (live) setLoaded({ key, result });
    });
    return () => {
      live = false;
    };
  }, [key, startDate, teacherId, durationMinutes, viewerTimezone]);

  const current = loaded?.key === key ? loaded.result : null;
  const combos = useMemo(() => {
    if (!current?.ok) return new Map<number, Combo[]>();
    const weeks = new Map<string, Set<number>>();
    for (const slot of current.data.slots) {
      const { weekday, minute } = weekdayMinuteInZone(slot, viewerTimezone);
      if (minute + durationMinutes > 1440) continue;
      const date = dateInZone(slot, viewerTimezone);
      const week = date < addDays(startDate, 7) ? 0 : 1;
      const id = `${weekday}-${minute}`;
      weeks.set(id, (weeks.get(id) ?? new Set()).add(week));
    }
    const byDay = new Map<number, Combo[]>();
    for (const [id, seen] of weeks) {
      const [weekday, minute] = id.split('-').map(Number) as [number, number];
      byDay.set(weekday, [
        ...(byDay.get(weekday) ?? []),
        { weekday, minute, steady: seen.size > 1 },
      ]);
    }
    for (const list of byDay.values()) list.sort((a, b) => a.minute - b.minute);
    return byDay;
  }, [current, viewerTimezone, durationMinutes, startDate]);

  const full = value.length >= sessionsPerWeek;
  const timeLabel = (minute: number) =>
    format.dateTime(new Date(Date.UTC(2024, 0, 1, 0, minute)), {
      timeStyle: 'short',
      timeZone: 'UTC',
    });
  const dayLabel = (weekday: number) =>
    format.dateTime(weekdayInstant(weekday), { weekday: 'long', timeZone: 'UTC' });

  const pick = (combo: Combo) => {
    const existing = value.find((slot) => slot.weekday === combo.weekday);
    if (existing?.startMinute === combo.minute) {
      onChange(value.filter((slot) => slot.weekday !== combo.weekday));
      return;
    }
    if (!existing && full) return;
    onChange(
      [
        ...value.filter((slot) => slot.weekday !== combo.weekday),
        { weekday: combo.weekday, startMinute: combo.minute },
      ].sort((a, b) => a.weekday - b.weekday),
    );
  };

  return (
    <div className="space-y-md">
      <div className="max-w-xs">
        <Field id="start-date" label={t('startDate')} hint={t('startDateHint')}>
          <Input
            id="start-date"
            type="date"
            min={today}
            max={addDays(today, 59)}
            value={startDate}
            onChange={(event) => {
              if (event.target.value) {
                onStartDate(event.target.value);
                onChange([]);
              }
            }}
            aria-describedby={describedBy('start-date', { hint: t('startDateHint') })}
          />
        </Field>
      </div>

      <p className="text-body-sm text-ink-3">
        {t('weeklyIntro', { count: sessionsPerWeek, zone: zoneLabel(viewerTimezone) })}
      </p>

      {current && !current.ok ? (
        <p role="alert" className="text-body-sm text-danger">
          {problem(current.error)}
        </p>
      ) : !current ? (
        <div className="space-y-xs" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <Skeleton key={d} className="block h-12 rounded-md" />
          ))}
        </div>
      ) : combos.size === 0 ? (
        <div className="flex items-start gap-sm rounded-lg border border-dashed border-rule-strong p-md text-body-sm text-ink-2">
          <CalendarSearchIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-3" />
          <p>{t('noWeekly')}</p>
        </div>
      ) : (
        <ul className="divide-y divide-rule overflow-hidden rounded-lg border border-rule bg-paper-raised">
          {WEEKDAYS.map((weekday) => {
            const options = combos.get(weekday) ?? [];
            const chosen = value.find((slot) => slot.weekday === weekday);
            return (
              <li
                key={weekday}
                className="grid gap-xs px-sm py-sm sm:grid-cols-[8rem_1fr] sm:items-center"
              >
                <span
                  className={cn(
                    'flex items-center gap-1.5 text-body-sm',
                    chosen ? 'font-medium text-green' : 'text-ink-2',
                  )}
                >
                  {chosen && <span aria-hidden="true" className="size-1.5 rotate-45 bg-green" />}
                  {dayLabel(weekday)}
                </span>
                {options.length === 0 ? (
                  <span className="text-body-sm text-ink-3">{t('dayUnavailable')}</span>
                ) : (
                  <ul
                    className="flex flex-wrap gap-1.5"
                    aria-label={t('timesOn', { day: dayLabel(weekday) })}
                  >
                    {options.map((combo) => {
                      const selected = chosen?.startMinute === combo.minute;
                      return (
                        <li key={combo.minute}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            disabled={!selected && !chosen && full}
                            onClick={() => pick(combo)}
                            title={combo.steady ? undefined : t('someWeeks')}
                            className={cn(
                              'min-h-9 rounded-md border px-2.5 tabular text-body-sm transition-colors duration-[250ms]',
                              'disabled:cursor-not-allowed disabled:opacity-40',
                              selected
                                ? 'border-green bg-green text-on-green'
                                : combo.steady
                                  ? 'border-rule-strong text-ink-1 hover:border-green'
                                  : 'border-dashed border-rule-strong text-ink-2 hover:border-green',
                            )}
                          >
                            {timeLabel(combo.minute)}
                            {!combo.steady && <span className="sr-only"> ({t('someWeeks')})</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-body-sm text-ink-2" aria-live="polite">
        {t('daysChosen', { chosen: value.length, count: sessionsPerWeek })}
      </p>
      <p className="flex items-center gap-sm text-body-sm text-ink-3">
        <span
          aria-hidden="true"
          className="inline-block h-4 w-6 rounded-sm border border-dashed border-rule-strong"
        />
        {t('someWeeksLegend')}
      </p>
    </div>
  );
}
