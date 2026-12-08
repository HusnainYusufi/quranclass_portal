'use client';

import { ArrowRightIcon, CalendarSyncIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  answerScheduleChangeAction,
  declineScheduleChangeAction,
  proposeScheduleChangeAction,
} from '@/app/actions/schedule-changes';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { WeeklyLines } from '@/components/learner/booking-parts';
import { weekdayInstant } from '@/components/learner/booking/dates';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { ScheduleChange, WeeklySlotInput } from '@/lib/api/scheduling-shared';
import { cn } from '@/lib/utils';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const MAX_MOVES_SHOWN = 6;

const toClock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const fromClock = (value: string): number | null => {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  return minute >= 0 && minute < 1440 ? minute : null;
};

interface Props {
  bookingId: string;
  /** The booking's zone: weekly times are wall times there. */
  bookingTimezone: string;
  viewerTimezone: string;
  sessionsPerWeek: number;
  currentSlots: WeeklySlotInput[];
  changes: ScheduleChange[];
  /** The caller is the Ustad, the payer or the learner of an active monthly booking. */
  canPropose: boolean;
  /** Today in the booking's zone, YYYY-MM-DD. */
  today: string;
}

function ChangeCard({
  change,
  viewerTimezone,
}: {
  change: ScheduleChange;
  viewerTimezone: string;
}) {
  const t = useTranslations('scheduling.changes');
  const format = useFormatter();
  const problem = useProblemMessage();
  const id = useId();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const pendingChange = change.status === 'PENDING';
  const moves = change.preview?.moves ?? [];
  const at = (iso: string) =>
    format.dateTime(new Date(iso), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: viewerTimezone,
    });

  const answer = (kind: 'accept' | 'withdraw') =>
    startTransition(async () => {
      setError(undefined);
      const result = await answerScheduleChangeAction({ changeId: change.id, answer: kind });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(
        kind === 'accept'
          ? t('acceptedToast', { count: result.data.movedCount ?? 0 })
          : t('withdrawnToast'),
      );
    });

  const decline = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError(t('reasonTooShort'));
      return;
    }
    startTransition(async () => {
      const result = await declineScheduleChangeAction({
        changeId: change.id,
        reason: reason.trim(),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setDeclining(false);
      toast.success(t('declinedToast'));
    });
  };

  return (
    <li
      className={cn(
        'space-y-sm rounded-lg border p-sm',
        pendingChange ? 'border-gold/50 bg-gold-tint/40' : 'border-rule',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-sm">
        <div className="space-y-0.5">
          <p className="text-body-sm font-medium text-ink-1">
            {change.mine ? t('byYou') : t(`by.${change.requestedBy}`)}
          </p>
          <p className="text-body-sm text-ink-3">
            {t('from', {
              date: format.dateTime(new Date(`${change.effectiveFrom}T12:00:00Z`), {
                dateStyle: 'medium',
                timeZone: 'UTC',
              }),
            })}
          </p>
        </div>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-label font-medium',
            pendingChange ? 'bg-gold-tint text-gold-ink' : 'bg-paper-sunken text-ink-2',
          )}
        >
          {t(`status.${change.status}`)}
        </span>
      </div>
      <div className="text-body-sm text-ink-1">
        <WeeklyLines
          slots={change.weeklySlots}
          timezone={change.timezone}
          viewerTimezone={viewerTimezone}
        />
      </div>
      {change.reason && (
        <blockquote dir="auto" className="border-s-2 border-gold ps-sm text-body-sm text-ink-2">
          {change.reason}
        </blockquote>
      )}
      {pendingChange && change.preview && (
        <div className="space-y-xs">
          {change.preview.problem ? (
            <p className="text-body-sm text-danger">{problem({ code: change.preview.problem })}</p>
          ) : (
            <>
              <p className="text-body-sm text-ink-2">{t('wouldMove', { count: moves.length })}</p>
              {moves.length > 0 && (
                <ul className="space-y-0.5 tabular text-body-sm text-ink-2">
                  {moves.slice(0, MAX_MOVES_SHOWN).map((move) => (
                    <li key={move.sessionId} className="flex flex-wrap items-center gap-1">
                      <span className="text-ink-3 line-through">{at(move.from)}</span>
                      <ArrowRightIcon
                        aria-label={t('movesTo')}
                        className="size-3.5 rtl:rotate-180"
                      />
                      <span>{at(move.to)}</span>
                    </li>
                  ))}
                  {moves.length > MAX_MOVES_SHOWN && (
                    <li className="text-ink-3">
                      {t('andMore', { count: moves.length - MAX_MOVES_SHOWN })}
                    </li>
                  )}
                </ul>
              )}
            </>
          )}
          <p className="text-label text-ink-3">
            {t('expires', {
              time: format.dateTime(new Date(change.expiresAt), {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: viewerTimezone,
              }),
            })}
          </p>
        </div>
      )}
      {change.status === 'ACCEPTED' && change.movedCount !== null && (
        <p className="text-body-sm text-ink-2">{t('moved', { count: change.movedCount })}</p>
      )}
      {change.status === 'DECLINED' && change.declineReason && (
        <p className="text-body-sm text-ink-2" dir="auto">
          <span className="text-ink-3">{t('declineReason')}: </span>
          {change.declineReason}
        </p>
      )}
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      {pendingChange && change.canRespond && !declining && (
        <div className="flex flex-wrap gap-xs">
          <Button
            size="sm"
            disabled={pending || Boolean(change.preview?.problem)}
            onClick={() => answer('accept')}
          >
            {t('accept')}
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setDeclining(true)}>
            {t('decline')}
          </Button>
        </div>
      )}
      {pendingChange && change.canRespond && declining && (
        <form onSubmit={decline} noValidate className="space-y-xs">
          <Field id={`${id}-reason`} label={t('declineLabel')}>
            <Textarea
              id={`${id}-reason`}
              dir="auto"
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <div className="flex flex-wrap gap-xs">
            <Button type="submit" size="sm" disabled={pending}>
              {t('confirmDecline')}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setDeclining(false)}>
              {t('back')}
            </Button>
          </div>
        </form>
      )}
      {pendingChange && change.mine && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => answer('withdraw')}>
          {t('withdraw')}
        </Button>
      )}
    </li>
  );
}

function ProposeForm({
  bookingId,
  bookingTimezone,
  sessionsPerWeek,
  currentSlots,
  today,
  onDone,
}: Pick<Props, 'bookingId' | 'bookingTimezone' | 'sessionsPerWeek' | 'currentSlots' | 'today'> & {
  onDone: () => void;
}) {
  const t = useTranslations('scheduling.changes');
  const format = useFormatter();
  const problem = useProblemMessage();
  const baseId = useId();
  const initial = Array.from({ length: sessionsPerWeek }, (_, i) => {
    const slot = currentSlots[i];
    return {
      weekday: slot?.weekday ?? WEEKDAYS[i % 7] ?? 1,
      time: toClock(slot?.startMinute ?? 17 * 60),
    };
  });
  const [rows, setRows] = useState(initial);
  const [effectiveFrom, setEffectiveFrom] = useState(today);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const weekdayName = (weekday: number) =>
    format.dateTime(weekdayInstant(weekday), { weekday: 'long', timeZone: 'UTC' });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const weeklySlots: WeeklySlotInput[] = [];
    for (const row of rows) {
      const startMinute = fromClock(row.time);
      if (startMinute === null) {
        setError(t('timeRequired'));
        return;
      }
      weeklySlots.push({ weekday: row.weekday, startMinute });
    }
    if (new Set(weeklySlots.map((slot) => slot.weekday)).size !== weeklySlots.length) {
      setError(t('oneADay'));
      return;
    }
    if (!effectiveFrom || effectiveFrom < today) {
      setError(t('fromRequired'));
      return;
    }
    const sorted = [...weeklySlots].sort((a, b) => a.weekday - b.weekday);
    const body = {
      bookingId,
      weeklySlots: sorted,
      effectiveFrom,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    const idempotencyKey = attempt.current.key;
    setError(undefined);
    startTransition(async () => {
      const result = await proposeScheduleChangeAction({ ...body, idempotencyKey });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('proposedToast'));
      onDone();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-sm border-t border-rule pt-sm">
      <p className="text-body-sm text-ink-3">{t('formHint', { zone: bookingTimezone })}</p>
      <fieldset className="space-y-xs">
        <legend className="mb-xs text-body-sm text-ink-2">{t('newTimes')}</legend>
        {rows.map((row, index) => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_8rem] gap-xs">
            <label className="sr-only" htmlFor={`${baseId}-day-${index}`}>
              {t('weekdayLabel', { n: index + 1 })}
            </label>
            <NativeSelect
              id={`${baseId}-day-${index}`}
              value={row.weekday}
              onChange={(event) =>
                setRows((current) =>
                  current.map((r, i) =>
                    i === index ? { ...r, weekday: Number(event.target.value) } : r,
                  ),
                )
              }
            >
              {WEEKDAYS.map((weekday) => (
                <option key={weekday} value={weekday}>
                  {weekdayName(weekday)}
                </option>
              ))}
            </NativeSelect>
            <label className="sr-only" htmlFor={`${baseId}-time-${index}`}>
              {t('timeLabel', { n: index + 1 })}
            </label>
            <Input
              id={`${baseId}-time-${index}`}
              type="time"
              step={300}
              dir="ltr"
              value={row.time}
              onChange={(event) =>
                setRows((current) =>
                  current.map((r, i) => (i === index ? { ...r, time: event.target.value } : r)),
                )
              }
            />
          </div>
        ))}
      </fieldset>
      <Field id={`${baseId}-from`} label={t('fromLabel')} hint={t('fromHint')}>
        <Input
          id={`${baseId}-from`}
          type="date"
          min={today}
          value={effectiveFrom}
          onChange={(event) => setEffectiveFrom(event.target.value)}
          aria-describedby={describedBy(`${baseId}-from`, { hint: t('fromHint') })}
        />
      </Field>
      <Field id={`${baseId}-reason`} label={t('reasonLabel')} optionalLabel={t('optional')}>
        <Textarea
          id={`${baseId}-reason`}
          dir="auto"
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-xs">
        <Button type="submit" disabled={pending}>
          {pending ? t('sending') : t('send')}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t('back')}
        </Button>
      </div>
    </form>
  );
}

/**
 * Changing a monthly booking's weekly times (PRD §8): one side proposes new
 * times from a date on; the other accepts, and every class from then on
 * moves, or declines. Pending proposals show which classes would move.
 */
export function ScheduleChangePanel(props: Props) {
  const t = useTranslations('scheduling.changes');
  const [proposing, setProposing] = useState(false);
  const pending = props.changes.find((change) => change.status === 'PENDING');
  const history = props.changes.filter((change) => change.status !== 'PENDING');

  return (
    <div className="space-y-sm">
      <div className="space-y-1 text-body-sm">
        <p className="text-ink-3">{t('current')}</p>
        <div className="text-ink-1">
          <WeeklyLines
            slots={props.currentSlots}
            timezone={props.bookingTimezone}
            viewerTimezone={props.viewerTimezone}
          />
        </div>
      </div>
      {pending && (
        <ul>
          <ChangeCard change={pending} viewerTimezone={props.viewerTimezone} />
        </ul>
      )}
      {props.canPropose && !pending && !proposing && (
        <Button variant="outline" size="sm" onClick={() => setProposing(true)}>
          <CalendarSyncIcon aria-hidden="true" />
          {t('propose')}
        </Button>
      )}
      {props.canPropose && !pending && proposing && (
        <ProposeForm {...props} onDone={() => setProposing(false)} />
      )}
      {history.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer rounded-sm text-body-sm text-green underline-offset-4 hover:underline">
            {t('history', { count: history.length })}
          </summary>
          <ul className="space-y-xs pt-sm">
            {history.map((change) => (
              <ChangeCard key={change.id} change={change} viewerTimezone={props.viewerTimezone} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
