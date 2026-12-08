'use client';

import { CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  approveCancellationAction,
  rejectCancellationAction,
} from '@/app/[locale]/admin/bookings/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { toMajorInput, toMinor } from '@/lib/format';
import { ActionDialog } from './action-dialog';
import { MoneyField, TextAreaField } from './fields';
import { useMoney } from './money';

/**
 * Approve with the policy outcome prefilled: the value of the cancelled
 * classes less the cancellation fee goes back in cash as far as cash was paid,
 * the rest as class credit (PRD §20). Staff may change the split or waive the
 * fee; any change needs a note, for the audit trail.
 */
export function ApproveCancellationDialog({
  cancellationId,
  policyMinor,
  maxMinor,
  feeMinor = 0,
  cashMaxMinor = maxMinor,
  currency,
}: {
  cancellationId: string;
  policyMinor: number;
  maxMinor: number;
  feeMinor?: number;
  cashMaxMinor?: number;
  currency: string;
}) {
  const t = useTranslations('adminOps.cancellations.approve');
  const tFinance = useTranslations('finance.cancellation');
  const money = useMoney();
  const split = (waive: boolean) => {
    const due = Math.max(0, policyMinor - (waive ? 0 : feeMinor));
    const cash = Math.min(due, cashMaxMinor);
    return { cash, credit: due - cash };
  };
  const initial = split(false);
  const [waiveFee, setWaiveFee] = useState(false);
  const [refund, setRefund] = useState(toMajorInput(initial.cash));
  const [credit, setCredit] = useState(toMajorInput(initial.credit));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ refund?: string; credit?: string; note?: string }>({});

  return (
    <ActionDialog
      trigger={
        <>
          <CheckIcon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      triggerVariant="default"
      title={t('title')}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => {
        const cash = toMinor(refund) ?? 0;
        const back = toMinor(credit) ?? 0;
        const found: typeof errors = {};
        if (Number.isNaN(cash) || cash < 0 || cash > cashMaxMinor) {
          found.refund = t('errorRefund', { max: money(cashMaxMinor, currency) });
        }
        if (Number.isNaN(back) || back < 0 || cash + back > maxMinor) {
          found.credit = tFinance('errorTotal', { max: money(maxMinor, currency) });
        }
        const policy = split(waiveFee);
        const changed = waiveFee || cash !== policy.cash || back !== policy.credit;
        if (changed && note.trim().length < 3) found.note = t('errorNote');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        const overridden = cash !== policy.cash || back !== policy.credit;
        return approveCancellationAction({
          cancellationId,
          ...(overridden ? { refundMinor: cash, creditMinor: back } : {}),
          ...(waiveFee ? { waiveFee: true } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        });
      }}
    >
      <dl className="grid grid-cols-2 gap-sm rounded-lg bg-paper-sunken p-sm text-body-sm">
        <div>
          <dt className="text-ink-3">{tFinance('value')}</dt>
          <dd className="tabular text-ink-1">{money(policyMinor, currency)}</dd>
        </div>
        <div>
          <dt className="text-ink-3">{tFinance('fee')}</dt>
          <dd className="tabular text-ink-1">
            {feeMinor > 0 ? `−${money(feeMinor, currency)}` : tFinance('noFee')}
          </dd>
        </div>
      </dl>
      {feeMinor > 0 && (
        <label className="flex items-start gap-sm text-body-sm text-ink-1">
          <input
            type="checkbox"
            checked={waiveFee}
            onChange={(e) => {
              const next = e.target.checked;
              setWaiveFee(next);
              const policy = split(next);
              setRefund(toMajorInput(policy.cash));
              setCredit(toMajorInput(policy.credit));
            }}
            className="mt-1 size-4 accent-[var(--green)]"
          />
          <span>{tFinance('waiveFee')}</span>
        </label>
      )}
      <MoneyField
        id="cancel-refund"
        label={tFinance('cash')}
        hint={tFinance('cashHint', { max: money(cashMaxMinor, currency) })}
        value={refund}
        onChange={(e) => setRefund(e.target.value)}
        error={errors.refund}
      />
      <MoneyField
        id="cancel-credit"
        label={tFinance('credit')}
        hint={tFinance('creditHint')}
        value={credit}
        onChange={(e) => setCredit(e.target.value)}
        error={errors.credit}
      />
      <TextAreaField
        id="cancel-note"
        label={t('note')}
        hint={t('noteHint')}
        rows={3}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={errors.note}
      />
    </ActionDialog>
  );
}

export function RejectCancellationDialog({ cancellationId }: { cancellationId: string }) {
  const t = useTranslations('adminOps.cancellations.reject');
  return (
    <ReasonDialog
      trigger={t('trigger')}
      title={t('title')}
      description={t('description')}
      label={t('label')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onConfirm={(note) => rejectCancellationAction({ cancellationId, note })}
    />
  );
}
