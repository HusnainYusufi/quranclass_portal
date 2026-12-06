'use client';

import { CopyIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { saveAvailabilityAction } from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { weeklyAnchor } from './dates';

interface Row {
  key: number;
  weekday: number;
  start: string;
  end: string;
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const pad = (n: number) => String(n).padStart(2, '0');
const toTime = (minute: number) =>
  minute >= 1440 ? '00:00' : `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

function toMinute(value: string, isEnd: boolean): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  // An end of 00:00 means midnight at the end of the day.
  return isEnd && minute === 0 ? 1440 : minute;
}

let nextKey = 1;

/**
 * The weekly hours students may book, in the Ustad's time zone. Several
 * windows per day; checked for overlaps before saving.
 */
export function AvailabilityEditor({
  initial,
  timeZone,
}: {
  initial: { weekday: number; startMinute: number; endMinute: number }[];
  timeZone: string;
}) {
  const t = useTranslations('teaching.availability');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((w, index) => ({
      // Negative keys for loaded rows; new rows count up from 1.
      key: -(index + 1),
      weekday: w.weekday,
      start: toTime(w.startMinute),
      end: toTime(w.endMinute),
    })),
  );
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [pending, startTransition] = useTransition();

  const change = (next: Row[]) => {
    setRows(next);
    setDirty(true);
    setErrors({});
  };

  const add = (weekday: number) => {
    const last = rows.filter((r) => r.weekday === weekday).at(-1);
    const startMinute = last ? (toMinute(last.end, true) ?? 1020) : 1020;
    const start = Math.min(startMinute, 1380);
    change([
      ...rows,
      { key: nextKey++, weekday, start: toTime(start), end: toTime(Math.min(start + 60, 1440)) },
    ]);
  };

  const copyToWeekdays = (weekday: number) => {
    const source = rows.filter((r) => r.weekday === weekday);
    const others = rows.filter((r) => r.weekday === weekday || r.weekday > 5);
    const copies = [1, 2, 3, 4, 5]
      .filter((d) => d !== weekday)
      .flatMap((d) => source.map((r) => ({ ...r, key: nextKey++, weekday: d })));
    change([...others, ...copies]);
  };

  const validate = () => {
    const found: Record<number, string> = {};
    const windows: { weekday: number; startMinute: number; endMinute: number }[] = [];
    for (const row of rows) {
      const startMinute = toMinute(row.start, false);
      const endMinute = toMinute(row.end, true);
      if (startMinute === null || endMinute === null || endMinute <= startMinute) {
        found[row.key] = t('endAfterStart');
        continue;
      }
      windows.push({ weekday: row.weekday, startMinute, endMinute });
    }
    for (const weekday of WEEKDAYS) {
      const day = rows
        .filter((r) => r.weekday === weekday && !found[r.key])
        .map((r) => ({
          key: r.key,
          s: toMinute(r.start, false) ?? 0,
          e: toMinute(r.end, true) ?? 0,
        }))
        .sort((a, b) => a.s - b.s);
      day.forEach((current, i) => {
        const previous = day[i - 1];
        if (previous && current.s < previous.e) found[current.key] = t('overlap');
      });
    }
    return { found, windows };
  };

  const save = () => {
    const { found, windows } = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    if (windows.length > 70) {
      toast.error(t('tooMany'));
      return;
    }
    startTransition(async () => {
      const result = await saveAvailabilityAction({ windows });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setDirty(false);
      toast.success(t('saved'));
    });
  };

  const total = rows.reduce((sum, r) => {
    const s = toMinute(r.start, false);
    const e = toMinute(r.end, true);
    return s !== null && e !== null && e > s ? sum + e - s : sum;
  }, 0);

  return (
    <section
      aria-labelledby="weekly-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <header className="mb-md flex flex-wrap items-end justify-between gap-sm">
        <div className="space-y-0.5">
          <h2 id="weekly-title" className="headline text-h3">
            {t('weeklyTitle')}
          </h2>
          <p className="text-body-sm text-ink-3">{t('weeklyBody', { zone: timeZone })}</p>
        </div>
        <p className="tabular text-body-sm text-ink-2">
          {t('total', { hours: Math.round((total / 60) * 10) / 10 })}
        </p>
      </header>
      <ol className="divide-y divide-rule">
        {WEEKDAYS.map((weekday) => {
          const dayRows = rows.filter((r) => r.weekday === weekday);
          const dayName = format.dateTime(weeklyAnchor(weekday), {
            weekday: 'long',
            timeZone: 'UTC',
          });
          return (
            <li key={weekday} className="grid gap-sm py-sm sm:grid-cols-[9rem_1fr]">
              <p className="pt-2 text-body font-medium text-ink-1">{dayName}</p>
              <div className="space-y-xs">
                {dayRows.length === 0 && (
                  <p className="pt-2 text-body-sm text-ink-3">{t('unavailable')}</p>
                )}
                {dayRows.map((row) => (
                  <div key={row.key}>
                    <div className="flex flex-wrap items-center gap-xs">
                      <Input
                        type="time"
                        step={900}
                        value={row.start}
                        aria-label={t('startOf', { day: dayName })}
                        aria-invalid={errors[row.key] ? true : undefined}
                        className="w-32 tabular"
                        onChange={(e) =>
                          change(
                            rows.map((r) =>
                              r.key === row.key ? { ...r, start: e.target.value } : r,
                            ),
                          )
                        }
                      />
                      <span aria-hidden="true" className="text-ink-3">
                        –
                      </span>
                      <Input
                        type="time"
                        step={900}
                        value={row.end}
                        aria-label={t('endOf', { day: dayName })}
                        aria-invalid={errors[row.key] ? true : undefined}
                        className="w-32 tabular"
                        onChange={(e) =>
                          change(
                            rows.map((r) =>
                              r.key === row.key ? { ...r, end: e.target.value } : r,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('remove')}
                        onClick={() => change(rows.filter((r) => r.key !== row.key))}
                      >
                        <Trash2Icon aria-hidden="true" />
                      </Button>
                    </div>
                    {errors[row.key] && (
                      <p role="alert" className="mt-1 text-body-sm text-danger">
                        {errors[row.key]}
                      </p>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap gap-xs">
                  <Button type="button" variant="ghost" size="sm" onClick={() => add(weekday)}>
                    <PlusIcon aria-hidden="true" />
                    {t('add')}
                  </Button>
                  {weekday <= 5 && dayRows.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToWeekdays(weekday)}
                    >
                      <CopyIcon aria-hidden="true" />
                      {t('copyWeekdays')}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] mt-md flex items-center justify-end gap-sm lg:bottom-md">
        {dirty && <span className="text-body-sm text-ink-3">{t('unsaved')}</span>}
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? t('saving') : t('save')}
        </Button>
      </div>
    </section>
  );
}
