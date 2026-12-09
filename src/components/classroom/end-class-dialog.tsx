'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { endClassAction } from '@/app/[locale]/classroom/live-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { EARLY_END_REASONS, type EarlyEndReason } from '@/lib/api/classroom-live-shared';

/**
 * The Ustad ends the class for everyone (PRD §12). Before the scheduled end
 * a reason is required: it is kept with the class and staff see it.
 */
export function EndClassDialog({
  sessionId,
  endsAt,
  open,
  onOpenChange,
  onEnded,
}: {
  sessionId: string;
  endsAt: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnded: () => void;
}) {
  const t = useTranslations('classroom.end');
  const problem = useProblemMessage();
  const [reason, setReason] = useState<EarlyEndReason | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  // Read when the dialog opens: the clock moves on while it stays open, and the API decides.
  const [early] = useState(() => Date.now() < new Date(endsAt).getTime());

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (early && !reason) {
      setError(t('reasonRequired'));
      return;
    }
    if (reason === 'OTHER' && !note.trim()) {
      setError(t('noteRequired'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await endClassAction({
        sessionId,
        ...(reason ? { reason } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      onOpenChange(false);
      onEnded();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('cancel')} className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{early ? t('bodyEarly') : t('body')}</DialogDescription>
          </DialogHeader>
          {early && (
            <Field id="end-reason" label={t('reason')} error={error}>
              <NativeSelect
                id="end-reason"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value as EarlyEndReason | '');
                  setError(undefined);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy('end-reason', { error })}
              >
                <option value="" disabled>
                  {t('choose')}
                </option>
                {EARLY_END_REASONS.map((value) => (
                  <option key={value} value={value}>
                    {t(`reasons.${value}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          {early && (
            <Field id="end-note" label={t('note')} hint={t('noteHint')}>
              <Textarea
                id="end-note"
                dir="auto"
                rows={3}
                maxLength={500}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setError(undefined);
                }}
                aria-describedby={describedBy('end-note', { hint: 'hint' })}
              />
            </Field>
          )}
          {!early && error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? t('ending') : t('confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
