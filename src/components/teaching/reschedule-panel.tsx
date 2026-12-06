'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { answerRescheduleAction, proposeRescheduleAction } from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Reschedule } from '@/lib/api/classes';
import { zonedLocalToIso } from '@/lib/time';

/**
 * Moving a class (PRD §8): propose a new time, or answer the family's
 * proposal. A missed class gets a replacement instead of a move.
 */
export function ReschedulePanel({
  sessionId,
  items,
  canPropose,
  timeZone,
}: {
  sessionId: string;
  items: Reschedule[];
  canPropose: boolean;
  timeZone: string;
}) {
  const t = useTranslations('teaching.reschedule');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [when, setWhen] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const pendingItem = items.find((r) => r.status === 'PENDING');

  const at = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone });

  const propose = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const proposedStartsAt = zonedLocalToIso(when, timeZone);
    if (!proposedStartsAt) {
      setError(t('chooseTime'));
      return;
    }
    startTransition(async () => {
      const result = await proposeRescheduleAction({
        sessionId,
        proposedStartsAt,
        reason: reason.trim() || undefined,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setWhen('');
      setReason('');
      toast.success(t('proposed'));
    });
  };

  const answer = (requestId: string, kind: 'accept' | 'decline' | 'cancel') =>
    startTransition(async () => {
      const result = await answerRescheduleAction({ requestId, answer: kind });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t(`done.${kind}`));
    });

  return (
    <section
      aria-labelledby="reschedule-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <h2 id="reschedule-title" className="mb-sm headline text-h3">
        {t('title')}
      </h2>
      {pendingItem && (
        <div className="mb-md rounded-xl border border-gold/50 bg-gold-tint p-sm text-body-sm text-ink-1">
          <p className="font-medium">
            {pendingItem.requestedByMe ? t('youProposed') : t('theyProposed')}{' '}
            <span className="tabular">{at(pendingItem.proposedStartsAt)}</span>
          </p>
          {pendingItem.reason && (
            <p className="mt-1 text-ink-2" dir="auto">
              {pendingItem.reason}
            </p>
          )}
          <div className="mt-sm flex flex-wrap gap-xs">
            {pendingItem.requestedByMe ? (
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => answer(pendingItem.id, 'cancel')}
              >
                {t('cancel')}
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() => answer(pendingItem.id, 'accept')}
                >
                  {t('accept')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => answer(pendingItem.id, 'decline')}
                >
                  {t('decline')}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      {canPropose && !pendingItem && (
        <form onSubmit={propose} noValidate className="space-y-sm">
          <Field
            id="reschedule-when"
            label={t('newTime')}
            hint={t('zoneHint', { zone: timeZone })}
            error={error}
          >
            <Input
              id="reschedule-when"
              type="datetime-local"
              value={when}
              onChange={(e) => {
                setWhen(e.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
            />
          </Field>
          <Field id="reschedule-reason" label={t('reason')}>
            <Input
              id="reschedule-reason"
              dir="auto"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="outline" disabled={pending}>
            {pending ? t('sending') : t('propose')}
          </Button>
        </form>
      )}
      {!canPropose && !pendingItem && <p className="text-body-sm text-ink-3">{t('notPossible')}</p>}
      {items.some((r) => r.status !== 'PENDING') && (
        <details className="mt-md text-body-sm">
          <summary className="cursor-pointer text-ink-2">{t('history')}</summary>
          <ul className="mt-xs divide-y divide-rule">
            {items
              .filter((r) => r.status !== 'PENDING')
              .map((r) => (
                <li key={r.id} className="flex justify-between gap-sm py-xs">
                  <span className="tabular">{at(r.proposedStartsAt)}</span>
                  <span className="text-ink-3">{t(`status.${r.status}`)}</span>
                </li>
              ))}
          </ul>
        </details>
      )}
    </section>
  );
}
