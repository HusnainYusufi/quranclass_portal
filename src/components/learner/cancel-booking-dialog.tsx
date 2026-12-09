'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { cancelBookingAction } from '@/app/[locale]/app/(learner)/bookings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { CANCELLATION_REASONS, type CancellationReason } from '@/lib/api/bookings-shared';

/**
 * Asks to end a booking (PRD §20). Unpaid bookings end at once; paid ones go
 * to the platform, which works out any refund. Nothing ends silently.
 */
export function CancelBookingDialog({
  bookingId,
  paid,
  audience = 'learner',
}: {
  bookingId: string;
  paid: boolean;
  /** 'ustad' swaps in wording written for the Ustad's side of the booking. */
  audience?: 'learner' | 'ustad';
}) {
  const tLearner = useTranslations('learner.cancel');
  const tUstad = useTranslations('learner.cancelUstad');
  const t = (key: Parameters<typeof tLearner>[0]): string =>
    audience === 'ustad' && tUstad.has(key as never) ? tUstad(key as never) : tLearner(key);
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CancellationReason | ''>('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason || details.trim().length < 10) {
      setError(t('required'));
      return;
    }
    const body = { bookingId, reasonCategory: reason, details: details.trim() };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    const idempotencyKey = attempt.current.key;
    startTransition(async () => {
      const result = await cancelBookingAction({ ...body, idempotencyKey });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setOpen(false);
      toast.success(result.data.status === 'APPROVED' ? t('cancelled') : t('sent'));
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t('open')}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={submit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{paid ? t('paidBody') : t('unpaidBody')}</DialogDescription>
          </DialogHeader>
          <Field id={`${id}-reason`} label={t('reason')}>
            <NativeSelect
              id={`${id}-reason`}
              value={reason}
              onChange={(event) => setReason(event.target.value as CancellationReason | '')}
            >
              <option value="">{t('choose')}</option>
              {CANCELLATION_REASONS.map((option) => (
                <option key={option} value={option}>
                  {t(`reasons.${option}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id={`${id}-details`} label={t('details')} hint={t('detailsHint')}>
            <Textarea
              id={`${id}-details`}
              rows={4}
              maxLength={2000}
              dir="auto"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </Field>
          {reason === 'SAFEGUARDING' && (
            <p className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">
              {t('safeguarding')}
            </p>
          )}
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('keep')}
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? t('sending') : paid ? t('submitPaid') : t('submitUnpaid')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
