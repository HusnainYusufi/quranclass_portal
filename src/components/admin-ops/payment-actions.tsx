'use client';

import { BadgeCheckIcon, UndoDotIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  createRefundAction,
  rejectPaymentAction,
  verifyPaymentAction,
} from '@/app/[locale]/admin/payments/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { Field } from '@/components/onboarding/field';
import { NativeSelect } from '@/components/ui/native-select';
import { toMajorInput, toMinor } from '@/lib/format';
import { ActionDialog } from './action-dialog';
import { MoneyField, TextAreaField, TextField } from './fields';
import { useMoney } from './money';

/**
 * Verify: the amount that reached the account, the account it reached (for
 * reconciliation) and the statement line that proves it.
 */
export function VerifyPaymentDialog({
  paymentId,
  expectedMinor,
  accounts = [],
  defaultAccountId = null,
}: {
  paymentId: string;
  expectedMinor: number;
  accounts?: { id: string; title: string }[];
  defaultAccountId?: string | null;
}) {
  const t = useTranslations('adminOps.payments.verify');
  const tFinance = useTranslations('finance.payments');
  const tCommon = useTranslations('adminOps.common');
  const [received, setReceived] = useState(toMajorInput(expectedMinor));
  const [statementRef, setStatementRef] = useState('');
  const [accountId, setAccountId] = useState(defaultAccountId ?? '');
  const [errors, setErrors] = useState<{ received?: string; ref?: string }>({});

  return (
    <ActionDialog
      trigger={
        <>
          <BadgeCheckIcon aria-hidden="true" />
          {t('confirm')}
        </>
      }
      triggerVariant="default"
      title={t('title')}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() => {
        const minor = toMinor(received);
        const found: typeof errors = {};
        if (minor === null || Number.isNaN(minor) || minor < 1)
          found.received = tCommon('errorAmount');
        if (!statementRef.trim()) found.ref = t('errorRef');
        setErrors(found);
        if (Object.keys(found).length > 0 || minor === null) return null;
        return verifyPaymentAction({
          paymentId,
          receivedAmountMinor: minor,
          statementRef: statementRef.trim(),
          ...(accountId ? { paymentAccountId: accountId } : {}),
        });
      }}
    >
      {accounts.length > 0 && (
        <Field id="verify-account" label={tFinance('receivedIn')} hint={tFinance('receivedInHint')}>
          <NativeSelect
            id="verify-account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            <option value="">{tFinance('accountUnknown')}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <MoneyField
        id="verify-received"
        label={t('received')}
        hint={t('receivedHint')}
        value={received}
        onChange={(e) => setReceived(e.target.value)}
        error={errors.received}
      />
      <TextField
        id="verify-ref"
        label={t('statementRef')}
        hint={t('statementRefHint')}
        dir="ltr"
        maxLength={120}
        autoComplete="off"
        value={statementRef}
        onChange={(e) => setStatementRef(e.target.value)}
        error={errors.ref}
      />
    </ActionDialog>
  );
}

export function RejectPaymentDialog({ paymentId }: { paymentId: string }) {
  const t = useTranslations('adminOps.payments.reject');
  return (
    <ReasonDialog
      trigger={t('trigger')}
      title={t('title')}
      description={t('description')}
      label={t('label')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onConfirm={(reason) => rejectPaymentAction({ paymentId, reason })}
    />
  );
}

/** A refund outside a cancellation; capped at what is left to refund. */
export function RefundInvoiceDialog({
  invoiceId,
  maxMinor,
  currency,
}: {
  invoiceId: string;
  maxMinor: number;
  currency: string;
}) {
  const t = useTranslations('adminOps.invoices.refund');
  const tCommon = useTranslations('adminOps.common');
  const money = useMoney();
  const max = money(maxMinor, currency);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({});

  return (
    <ActionDialog
      trigger={
        <>
          <UndoDotIcon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      title={t('title')}
      description={t('description', { max })}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onDone={() => {
        setAmount('');
        setReason('');
      }}
      onSubmit={() => {
        const minor = toMinor(amount);
        const found: typeof errors = {};
        if (minor === null || Number.isNaN(minor) || minor < 1 || minor > maxMinor) {
          found.amount = t('errorAmount', { max });
        }
        if (reason.trim().length < 3) found.reason = tCommon('errorReason');
        setErrors(found);
        if (Object.keys(found).length > 0 || minor === null) return null;
        return createRefundAction({ invoiceId, amountMinor: minor, reason: reason.trim() });
      }}
    >
      <MoneyField
        id="refund-amount"
        label={t('amount')}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={errors.amount}
      />
      <TextAreaField
        id="refund-reason"
        label={t('reason')}
        rows={3}
        maxLength={1000}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={errors.reason}
      />
    </ActionDialog>
  );
}
