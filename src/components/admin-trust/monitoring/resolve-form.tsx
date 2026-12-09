'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { resolveSessionAction } from '@/app/[locale]/admin/monitoring/sessions/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Outcome = 'COMPLETED' | 'CANCELLED' | 'RESTORE';

/**
 * Decide a disputed class: count it as held (the Ustad is paid) or cancel it
 * (the learner keeps the class). The reason goes to the audit log.
 */
export function ResolveForm({
  sessionId,
  disputedStatus = null,
  disputedStatusLabel,
}: {
  sessionId: string;
  /** For a disputed class: the outcome that was disputed, which RESTORE keeps. */
  disputedStatus?: string | null;
  disputedStatusLabel?: string;
}) {
  const t = useTranslations('adminTrust.sessions');
  const tFinance = useTranslations('finance.resolve');
  const problem = useProblemMessage();
  const [outcome, setOutcome] = useState<Outcome>();
  const [creditLearner, setCreditLearner] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!outcome) {
      setError(t('chooseOutcome'));
      return;
    }
    if (reason.trim().length < 3) {
      setError(t('reasonRequired'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await resolveSessionAction({
        id: sessionId,
        outcome,
        reason: reason.trim(),
        ...(outcome === 'CANCELLED' && creditLearner ? { creditLearner: true } : {}),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('resolved'));
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-md">
      <fieldset className="space-y-sm">
        <legend className="mb-xs text-body-sm text-ink-2">{t('outcome')}</legend>
        {(disputedStatus
          ? (['RESTORE', 'COMPLETED', 'CANCELLED'] as const)
          : (['COMPLETED', 'CANCELLED'] as const)
        ).map((value) => (
          <label
            key={value}
            className={cn(
              'flex cursor-pointer gap-sm rounded-lg border p-sm transition-colors duration-[250ms]',
              outcome === value
                ? 'border-green bg-green-tint'
                : 'border-rule hover:border-rule-strong',
            )}
          >
            <input
              type="radio"
              name="outcome"
              value={value}
              checked={outcome === value}
              onChange={() => {
                setOutcome(value);
                setError(undefined);
              }}
              className="mt-1 size-4 accent-[var(--green)]"
            />
            <span>
              <span className="block text-body-sm font-medium text-ink-1">
                {value === 'RESTORE'
                  ? t('outcomeRestore', { status: disputedStatusLabel ?? '' })
                  : t(value === 'COMPLETED' ? 'outcomeHeld' : 'outcomeCancelled')}
              </span>
              <span className="text-body-sm text-ink-3">
                {value === 'RESTORE'
                  ? t('outcomeRestoreHint')
                  : t(value === 'COMPLETED' ? 'outcomeHeldHint' : 'outcomeCancelledHint')}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      {outcome === 'CANCELLED' && (
        <label className="flex items-start gap-sm rounded-lg border border-rule p-sm text-body-sm">
          <input
            type="checkbox"
            checked={creditLearner}
            onChange={(event) => setCreditLearner(event.target.checked)}
            className="mt-1 size-4 accent-[var(--green)]"
          />
          <span>
            <span className="block font-medium text-ink-1">{tFinance('credit')}</span>
            <span className="text-ink-3">{tFinance('creditHint')}</span>
          </span>
        </label>
      )}
      <Field id="resolve-reason" label={t('reason')} error={error}>
        <Textarea
          id="resolve-reason"
          dir="auto"
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(undefined);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy('resolve-reason', { error })}
        />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t('working') : t('resolve')}
      </Button>
    </form>
  );
}
