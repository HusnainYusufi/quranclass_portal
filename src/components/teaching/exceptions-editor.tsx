'use client';

import { Trash2Icon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { addExceptionAction, removeExceptionAction } from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { ConflictList } from '@/components/scheduling/conflict-list';
import { conflictsFrom, type SessionConflict } from '@/lib/api/scheduling-shared';
import { zonedLocalToIso } from '@/lib/time';

const KINDS = ['LEAVE', 'BREAK', 'BLOCKED'] as const;
type Kind = (typeof KINDS)[number];

export interface ExceptionItem {
  id: string;
  kind: Kind;
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

/**
 * Time off and one-off blocks on top of the weekly hours. Entered as wall
 * time in the Ustad's zone, whatever the browser's zone is. When booked
 * classes fall inside, the API lists them and the Ustad confirms before the
 * time off is added and those learners are told.
 */
export function ExceptionsEditor({
  items,
  timeZone,
}: {
  items: ExceptionItem[];
  timeZone: string;
}) {
  const t = useTranslations('teaching.exceptions');
  const tConflicts = useTranslations('scheduling.conflicts');
  const format = useFormatter();
  const [clashes, setClashes] = useState<SessionConflict[] | null>(null);
  const problem = useProblemMessage();
  const [kind, setKind] = useState<Kind>('LEAVE');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);

  const range = (item: ExceptionItem) =>
    format.dateTimeRange(new Date(item.startsAt), new Date(item.endsAt), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    });

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save(false);
  };

  const save = (acknowledgeConflicts: boolean) => {
    const startsAt = zonedLocalToIso(start, timeZone);
    const endsAt = zonedLocalToIso(end, timeZone);
    if (!startsAt || !endsAt) {
      setError(t('fillBoth'));
      return;
    }
    if (new Date(endsAt) <= new Date(startsAt)) {
      setError(t('endAfterStart'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await addExceptionAction({
        kind,
        startsAt,
        endsAt,
        reason: reason.trim() || undefined,
        ...(acknowledgeConflicts ? { acknowledgeConflicts: true } : {}),
      });
      if (!result.ok) {
        if (result.error.code === 'time-off-conflicts-classes') {
          setClashes(conflictsFrom(result.error.details));
          return;
        }
        setError(problem(result.error));
        return;
      }
      setClashes(null);
      setStart('');
      setEnd('');
      setReason('');
      toast.success(t('added'));
    });
  };

  const remove = (id: string) => {
    setRemoving(id);
    startTransition(async () => {
      const result = await removeExceptionAction({ exceptionId: id });
      setRemoving(null);
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('removed'));
    });
  };

  return (
    <section
      aria-labelledby="exceptions-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <h2 id="exceptions-title" className="headline text-h3">
        {t('title')}
      </h2>
      <p className="mb-md text-body-sm text-ink-3">{t('body')}</p>
      {items.length === 0 ? (
        <p className="mb-md text-body-sm text-ink-3">{t('empty')}</p>
      ) : (
        <ul className="mb-md divide-y divide-rule">
          {items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-sm py-sm">
              <div className="min-w-0">
                <p className="text-body-sm font-medium text-ink-1">{t(`kinds.${item.kind}`)}</p>
                <p className="tabular text-body-sm text-ink-2">{range(item)}</p>
                {item.reason && (
                  <p className="text-body-sm text-ink-3" dir="auto">
                    {item.reason}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('remove')}
                disabled={removing === item.id}
                onClick={() => remove(item.id)}
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} noValidate className="space-y-sm border-t border-rule pt-md">
        <h3 className="text-body font-medium text-ink-1">{t('addTitle')}</h3>
        <Field id="exception-kind" label={t('kind')}>
          <NativeSelect
            id="exception-kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <div className="grid gap-sm sm:grid-cols-2">
          <Field id="exception-start" label={t('from')}>
            <Input
              id="exception-start"
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              aria-invalid={error ? true : undefined}
            />
          </Field>
          <Field id="exception-end" label={t('to')}>
            <Input
              id="exception-end"
              type="datetime-local"
              value={end}
              min={start || undefined}
              onChange={(e) => setEnd(e.target.value)}
              aria-invalid={error ? true : undefined}
            />
          </Field>
        </div>
        <Field id="exception-reason" label={t('reason')} hint={t('reasonHint')}>
          <Input
            id="exception-reason"
            dir="auto"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-describedby="exception-reason-hint"
          />
        </Field>
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        {clashes && (
          <div
            role="alertdialog"
            aria-labelledby="exception-clashes-title"
            className="space-y-xs rounded-lg border border-gold/50 bg-gold-tint/50 p-sm"
          >
            <p id="exception-clashes-title" className="text-body-sm font-medium text-ink-1">
              {tConflicts('confirmTitle', { count: clashes.length })}
            </p>
            <p className="text-body-sm text-ink-2">{tConflicts('confirmBody')}</p>
            <ConflictList
              conflicts={clashes}
              timeZone={timeZone}
              classesPath="/app/ustad/classes"
              className="bg-paper-raised"
            />
            <div className="flex flex-wrap gap-xs pt-xs">
              <Button type="button" size="sm" disabled={pending} onClick={() => save(true)}>
                {tConflicts('confirm')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setClashes(null)}>
                {tConflicts('keepEditing')}
              </Button>
            </div>
          </div>
        )}
        <Button type="submit" disabled={pending}>
          {pending && !removing ? t('adding') : t('add')}
        </Button>
      </form>
    </section>
  );
}
