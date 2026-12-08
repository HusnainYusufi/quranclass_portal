'use client';

import { FlagIcon, ScaleIcon, TimerOffIcon } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { disputeClassAction } from '@/app/[locale]/classroom/live-actions';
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
import {
  DISPUTE_REASONS,
  type DisputeReason,
  type EarlyEnd,
  type SessionDispute,
} from '@/lib/api/classroom-live-shared';

/**
 * After a class: why it ended early, a dispute under review, or the way to
 * dispute the outcome while the window is open (PRD §12). Renders nothing
 * when none of these apply.
 */
export function OutcomeCard({
  sessionId,
  earlyEnd,
  dispute,
  disputeUntil,
  timeZone,
}: {
  sessionId: string;
  earlyEnd: EarlyEnd | null;
  dispute: SessionDispute | null;
  disputeUntil: string | null;
  timeZone: string;
}) {
  const t = useTranslations('classroom.outcome');
  const tEnd = useTranslations('classroom.end.reasons');
  const tReason = useTranslations('classroom.outcome.reasons');
  const tStatus = useTranslations('classEnums.status');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const [open, setOpen] = useState(false);
  const canDispute = !dispute && disputeUntil !== null && now < new Date(disputeUntil);
  if (!earlyEnd && !dispute && !canDispute) return null;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone });

  return (
    <section
      aria-labelledby="outcome-title"
      className="space-y-sm rounded-xl border border-rule bg-paper-raised p-md"
    >
      <h2 id="outcome-title" className="text-body font-medium text-ink-1">
        {t('title')}
      </h2>
      {earlyEnd && (
        <p className="flex gap-xs text-body-sm text-ink-2">
          <TimerOffIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
          <span>
            {t('endedEarly', { time: when(earlyEnd.at), reason: tEnd(earlyEnd.reason) })}
            {earlyEnd.note && (
              <span dir="auto" className="block text-ink-3">
                “{earlyEnd.note}”
              </span>
            )}
          </span>
        </p>
      )}
      {dispute && (
        <p className="flex gap-xs rounded-lg bg-gold-tint p-sm text-body-sm text-ink-1">
          <ScaleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
          <span>
            {dispute.byMe ? t('disputedByMe') : t('disputedByOther')}{' '}
            <span className="text-ink-2">
              {t('disputedDetail', {
                status: tStatus(dispute.previousStatus as Parameters<typeof tStatus>[0]),
                reason: tReason(dispute.reason),
                time: when(dispute.disputedAt),
              })}
            </span>
          </span>
        </p>
      )}
      {canDispute && disputeUntil && (
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <p className="text-body-sm text-ink-3">{t('window', { time: when(disputeUntil) })}</p>
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <FlagIcon aria-hidden="true" />
            {t('dispute')}
          </Button>
        </div>
      )}
      {open && <DisputeDialog sessionId={sessionId} open={open} onOpenChange={setOpen} />}
    </section>
  );
}

function DisputeDialog({
  sessionId,
  open,
  onOpenChange,
}: {
  sessionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('classroom.outcome');
  const problem = useProblemMessage();
  const [reason, setReason] = useState<DisputeReason | ''>('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string>();
  // One key per dialog: a retried submit is stored once.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason) {
      setError(t('reasonRequired'));
      return;
    }
    if (details.trim().length < 10) {
      setError(t('detailsTooShort'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await disputeClassAction({
        sessionId,
        reason,
        details: details.trim(),
        idempotencyKey,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('sent', { number: result.data.number }));
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('cancel')} className="sm:max-w-lg">
        <form onSubmit={submit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>{t('dialogBody')}</DialogDescription>
          </DialogHeader>
          <Field id="dispute-reason" label={t('reason')}>
            <NativeSelect
              id="dispute-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value as DisputeReason | '');
                setError(undefined);
              }}
            >
              <option value="" disabled>
                {t('choose')}
              </option>
              {DISPUTE_REASONS.map((value) => (
                <option key={value} value={value}>
                  {t(`reasons.${value}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="dispute-details" label={t('details')} error={error} hint={t('detailsHint')}>
            <Textarea
              id="dispute-details"
              dir="auto"
              rows={4}
              maxLength={4000}
              value={details}
              onChange={(event) => {
                setDetails(event.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy('dispute-details', { error, hint: 'hint' })}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t('sending') : t('send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
