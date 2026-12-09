'use client';

import { ScaleIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  openDisputeAction,
  resolveDisputeAction,
  settleUnappliedAction,
} from '@/app/[locale]/admin/payments/finance-actions';
import {
  DISPUTE_RESOLUTIONS,
  SETTLE_OUTCOMES,
  type DisputeResolution,
  type SettleOutcome,
} from '@/lib/api/finance-shared';
import { toMinor } from '@/lib/format';
import { ActionDialog } from './action-dialog';
import { MoneyField, TextAreaField } from './fields';
import { useMoney } from './money';

/** Opens a dispute on a paid invoice: earnings not yet paid out are held. */
export function OpenDisputeDialog({ invoiceId }: { invoiceId: string }) {
  const t = useTranslations('finance.disputes.open');
  const tCommon = useTranslations('adminOps.common');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  return (
    <ActionDialog
      trigger={
        <>
          <ScaleIcon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      title={t('title')}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onDone={() => {
        setKey(crypto.randomUUID());
        setReason('');
      }}
      onSubmit={() => {
        if (reason.trim().length < 3) {
          setError(tCommon('errorReason'));
          return null;
        }
        setError(undefined);
        return openDisputeAction({ invoiceId, reason: reason.trim(), idempotencyKey: key });
      }}
    >
      <TextAreaField
        id={`dispute-reason-${invoiceId}`}
        label={t('reason')}
        hint={t('reasonHint')}
        rows={3}
        maxLength={1000}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={error}
      />
    </ActionDialog>
  );
}

/** Closes a dispute: no action, a refund, or class credit, up to what can still go back. */
export function ResolveDisputeDialog({
  disputeId,
  maxMinor,
  currency,
}: {
  disputeId: string;
  maxMinor: number;
  currency: string;
}) {
  const t = useTranslations('finance.disputes.resolve');
  const tResolution = useTranslations('finance.disputeResolution');
  const tCommon = useTranslations('adminOps.common');
  const money = useMoney();
  const [key] = useState(() => crypto.randomUUID());
  const [resolution, setResolution] = useState<DisputeResolution>('NO_ACTION');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; note?: string }>({});
  const needsAmount = resolution !== 'NO_ACTION';
  return (
    <ActionDialog
      trigger={t('trigger')}
      triggerVariant="default"
      triggerSize="sm"
      title={t('title')}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => {
        const minor = toMinor(amount) ?? Number.NaN;
        const found: typeof errors = {};
        if (needsAmount && (Number.isNaN(minor) || minor < 1 || minor > maxMinor)) {
          found.amount = t('errorAmount', { max: money(maxMinor, currency) });
        }
        if (note.trim().length < 3) found.note = tCommon('errorReason');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        return resolveDisputeAction({
          disputeId,
          resolution,
          note: note.trim(),
          idempotencyKey: key,
          ...(needsAmount ? { amountMinor: minor } : {}),
        });
      }}
    >
      <fieldset className="space-y-xs">
        <legend className="mb-xs text-body-sm font-medium text-ink-2">{t('outcome')}</legend>
        {DISPUTE_RESOLUTIONS.map((value) => (
          <label
            key={value}
            className="flex cursor-pointer gap-sm rounded-lg border border-rule p-sm has-checked:border-green has-checked:bg-green-tint"
          >
            <input
              type="radio"
              name={`resolution-${disputeId}`}
              value={value}
              checked={resolution === value}
              onChange={() => setResolution(value)}
              className="mt-1 size-4 accent-[var(--green)]"
            />
            <span>
              <span className="block text-body-sm font-medium text-ink-1">
                {tResolution(value)}
              </span>
              <span className="text-body-sm text-ink-3">{t(`hint.${value}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {needsAmount && (
        <MoneyField
          id={`dispute-amount-${disputeId}`}
          label={tCommon('amount')}
          hint={t('amountHint', { max: money(maxMinor, currency) })}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
        />
      )}
      <TextAreaField
        id={`dispute-note-${disputeId}`}
        label={t('note')}
        rows={3}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={errors.note}
      />
    </ActionDialog>
  );
}

/** Money that bought nothing: refund it in full, or return it as class credit. */
export function SettleUnappliedDialog({
  invoiceId,
  amountMinor,
  currency,
}: {
  invoiceId: string;
  amountMinor: number;
  currency: string;
}) {
  const t = useTranslations('finance.unapplied.settle');
  const tOutcome = useTranslations('finance.settleOutcome');
  const tCommon = useTranslations('adminOps.common');
  const money = useMoney();
  const [key] = useState(() => crypto.randomUUID());
  const [outcome, setOutcome] = useState<SettleOutcome>('REFUND');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  return (
    <ActionDialog
      trigger={t('trigger')}
      triggerVariant="default"
      triggerSize="sm"
      title={t('title')}
      description={t('description', { amount: money(amountMinor, currency) })}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => {
        if (note.trim().length < 3) {
          setError(tCommon('errorReason'));
          return null;
        }
        setError(undefined);
        return settleUnappliedAction({
          invoiceId,
          outcome,
          note: note.trim(),
          idempotencyKey: key,
        });
      }}
    >
      <fieldset className="space-y-xs">
        <legend className="mb-xs text-body-sm font-medium text-ink-2">{t('outcome')}</legend>
        {SETTLE_OUTCOMES.map((value) => (
          <label
            key={value}
            className="flex cursor-pointer gap-sm rounded-lg border border-rule p-sm has-checked:border-green has-checked:bg-green-tint"
          >
            <input
              type="radio"
              name={`settle-${invoiceId}`}
              value={value}
              checked={outcome === value}
              onChange={() => setOutcome(value)}
              className="mt-1 size-4 accent-[var(--green)]"
            />
            <span>
              <span className="block text-body-sm font-medium text-ink-1">{tOutcome(value)}</span>
              <span className="text-body-sm text-ink-3">{t(`hint.${value}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <TextAreaField
        id={`settle-note-${invoiceId}`}
        label={t('note')}
        rows={3}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={error}
      />
    </ActionDialog>
  );
}
