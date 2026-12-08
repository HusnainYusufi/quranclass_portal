'use client';

import { Trash2Icon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  addTimeOffAction,
  removeTimeOffAction,
} from '@/app/[locale]/app/(learner)/time-off/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { LearnerTimeOff, SessionConflict } from '@/lib/api/scheduling-shared';
import { ConflictList } from './conflict-list';

/**
 * A learner's days off (PRD §8): new monthly periods skip them, and the
 * classes already booked inside them are listed so each can be moved. The
 * Ustad is told either way.
 */
export function TimeOffManager({
  studentId,
  learnerName,
  items,
  viewerTimezone,
  today,
}: {
  studentId: string;
  learnerName: string | null;
  items: LearnerTimeOff[];
  viewerTimezone: string;
  /** Today in the viewer's zone, YYYY-MM-DD. */
  today: string;
}) {
  const t = useTranslations('scheduling.timeOff');
  const format = useFormatter();
  const problem = useProblemMessage();
  const baseId = useId();
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [conflicts, setConflicts] = useState<SessionConflict[] | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const range = (item: LearnerTimeOff) =>
    format.dateTimeRange(
      new Date(`${item.startsOn}T12:00:00Z`),
      new Date(`${item.endsOn}T12:00:00Z`),
      { dateStyle: 'medium', timeZone: 'UTC' },
    );

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!startsOn || !endsOn) {
      setError(t('fillBoth'));
      return;
    }
    if (endsOn < startsOn) {
      setError(t('endAfterStart'));
      return;
    }
    const body = {
      studentId,
      startsOn,
      endsOn,
      timezone: viewerTimezone,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    const idempotencyKey = attempt.current.key;
    setError(undefined);
    startTransition(async () => {
      const result = await addTimeOffAction({ ...body, idempotencyKey });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setConflicts(result.data.conflicts);
      setStartsOn('');
      setEndsOn('');
      setReason('');
      toast.success(t('added'));
    });
  };

  const remove = (timeOffId: string) => {
    setRemoving(timeOffId);
    startTransition(async () => {
      const result = await removeTimeOffAction({ studentId, timeOffId });
      setRemoving(null);
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('removed'));
    });
  };

  return (
    <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section
        aria-labelledby={`${baseId}-list`}
        className="rounded-xl border border-rule bg-paper-raised p-md"
      >
        <h2 id={`${baseId}-list`} className="mb-sm text-body font-medium text-ink-1">
          {learnerName ? t('listFor', { name: learnerName }) : t('list')}
        </h2>
        {items.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('empty')}</p>
        ) : (
          <ul className="divide-y divide-rule">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-sm py-sm">
                <div className="min-w-0">
                  <p className="tabular text-body-sm font-medium text-ink-1">{range(item)}</p>
                  {item.reason && (
                    <p className="text-body-sm text-ink-3" dir="auto">
                      {item.reason}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('remove', { range: range(item) })}
                  disabled={removing === item.id}
                  onClick={() => remove(item.id)}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby={`${baseId}-add`}
        className="space-y-sm rounded-xl border border-rule bg-paper-raised p-md"
      >
        <h2 id={`${baseId}-add`} className="text-body font-medium text-ink-1">
          {t('addTitle')}
        </h2>
        <p className="text-body-sm text-ink-3">{t('addHint')}</p>
        <form onSubmit={add} noValidate className="space-y-sm">
          <div className="grid gap-sm sm:grid-cols-2">
            <Field id={`${baseId}-start`} label={t('from')}>
              <Input
                id={`${baseId}-start`}
                type="date"
                min={today}
                value={startsOn}
                onChange={(event) => {
                  setStartsOn(event.target.value);
                  if (!endsOn) setEndsOn(event.target.value);
                }}
                aria-invalid={error ? true : undefined}
              />
            </Field>
            <Field id={`${baseId}-end`} label={t('to')}>
              <Input
                id={`${baseId}-end`}
                type="date"
                min={startsOn || today}
                value={endsOn}
                onChange={(event) => setEndsOn(event.target.value)}
                aria-invalid={error ? true : undefined}
              />
            </Field>
          </div>
          <Field id={`${baseId}-reason`} label={t('reason')} hint={t('reasonHint')}>
            <Input
              id={`${baseId}-reason`}
              dir="auto"
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby={describedBy(`${baseId}-reason`, { hint: t('reasonHint') })}
            />
          </Field>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            {pending && !removing ? t('adding') : t('add')}
          </Button>
        </form>
        {conflicts !== null && (
          <div aria-live="polite" className="space-y-xs border-t border-rule pt-sm">
            {conflicts.length === 0 ? (
              <p className="text-body-sm text-ink-2">{t('noConflicts')}</p>
            ) : (
              <>
                <p className="text-body-sm font-medium text-ink-1">
                  {t('conflicts', { count: conflicts.length })}
                </p>
                <p className="text-body-sm text-ink-3">{t('conflictsHint')}</p>
                <ConflictList
                  conflicts={conflicts}
                  timeZone={viewerTimezone}
                  showStudent={false}
                  classesPath="/app/classes"
                />
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
