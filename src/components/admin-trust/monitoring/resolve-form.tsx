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

type Outcome = 'COMPLETED' | 'CANCELLED';

/**
 * Decide a disputed class: count it as held (the Ustad is paid) or cancel it
 * (the learner keeps the class). The reason goes to the audit log.
 */
export function ResolveForm({ sessionId }: { sessionId: string }) {
  const t = useTranslations('adminTrust.sessions');
  const problem = useProblemMessage();
  const [outcome, setOutcome] = useState<Outcome>();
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
      const result = await resolveSessionAction({ id: sessionId, outcome, reason: reason.trim() });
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
        {(['COMPLETED', 'CANCELLED'] as const).map((value) => (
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
                {t(value === 'COMPLETED' ? 'outcomeHeld' : 'outcomeCancelled')}
              </span>
              <span className="text-body-sm text-ink-3">
                {t(value === 'COMPLETED' ? 'outcomeHeldHint' : 'outcomeCancelledHint')}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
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
