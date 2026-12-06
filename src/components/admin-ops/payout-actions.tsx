'use client';

import { BanknoteIcon, CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { payoutAction, refundAction } from '@/app/[locale]/admin/payouts/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { Field } from '@/components/onboarding/field';
import { NativeSelect } from '@/components/ui/native-select';
import type { PaymentMethod } from '@/lib/api/admin-finance';
import { ActionDialog } from './action-dialog';
import { TextField } from './fields';
import { useMoney } from './money';

const METHODS: PaymentMethod[] = ['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'RAAST', 'OTHER'];

export function ApprovePayoutDialog({
  payoutId,
  amountMinor,
  currency,
}: {
  payoutId: string;
  amountMinor: number;
  currency: string;
}) {
  const t = useTranslations('adminOps.payouts.approve');
  const money = useMoney();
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
      description={t('description', { amount: money(amountMinor, currency) })}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => payoutAction({ action: 'approve', payoutId })}
    />
  );
}

export function RejectPayoutDialog({ payoutId }: { payoutId: string }) {
  const t = useTranslations('adminOps.payouts.reject');
  return (
    <ReasonDialog
      trigger={t('trigger')}
      title={t('title')}
      description={t('description')}
      label={t('label')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onConfirm={(reason) => payoutAction({ action: 'reject', payoutId, reason })}
    />
  );
}

export function MarkPayoutPaidDialog({
  payoutId,
  amountMinor,
  currency,
}: {
  payoutId: string;
  amountMinor: number;
  currency: string;
}) {
  const t = useTranslations('adminOps.payouts.markPaid');
  const money = useMoney();
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string>();
  return (
    <ActionDialog
      trigger={
        <>
          <BanknoteIcon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      triggerVariant="default"
      title={t('title')}
      description={t('description', { amount: money(amountMinor, currency) })}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => {
        if (!reference.trim()) {
          setError(t('errorRef'));
          return null;
        }
        setError(undefined);
        return payoutAction({ action: 'mark-paid', payoutId, reference: reference.trim() });
      }}
    >
      <TextField
        id="payout-reference"
        label={t('reference')}
        dir="ltr"
        maxLength={120}
        autoComplete="off"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        error={error}
      />
    </ActionDialog>
  );
}

export function MarkRefundPaidDialog({
  refundId,
  amountMinor,
  currency,
}: {
  refundId: string;
  amountMinor: number;
  currency: string;
}) {
  const t = useTranslations('adminOps.refunds.markPaid');
  const tMethod = useTranslations('adminOps.method');
  const money = useMoney();
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string>();
  const selectId = `refund-method-${refundId}`;
  return (
    <ActionDialog
      trigger={t('trigger')}
      title={t('title')}
      description={t('description', { amount: money(amountMinor, currency) })}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => {
        if (!reference.trim()) {
          setError(t('errorRef'));
          return null;
        }
        setError(undefined);
        return refundAction({ action: 'mark-paid', refundId, method, reference: reference.trim() });
      }}
    >
      <Field id={selectId} label={t('method')}>
        <NativeSelect
          id={selectId}
          value={method}
          onChange={(e) => setMethod(e.target.value as PaymentMethod)}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {tMethod(m)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <TextField
        id={`refund-reference-${refundId}`}
        label={t('reference')}
        dir="ltr"
        maxLength={120}
        autoComplete="off"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        error={error}
      />
    </ActionDialog>
  );
}

export function CancelRefundDialog({ refundId }: { refundId: string }) {
  const t = useTranslations('adminOps.refunds.cancel');
  return (
    <ReasonDialog
      trigger={t('trigger')}
      triggerVariant="ghost"
      title={t('title')}
      description={t('description')}
      label={t('label')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onConfirm={(reason) => refundAction({ action: 'cancel', refundId, reason })}
    />
  );
}
