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
 * Approve with the policy refund prefilled. Staff may change the amount (up to
 * the refundable balance); a changed amount needs a note, for the audit trail.
 */
export function ApproveCancellationDialog({
  cancellationId,
  policyMinor,
  maxMinor,
  currency,
}: {
  cancellationId: string;
  policyMinor: number;
  maxMinor: number;
  currency: string;
}) {
  const t = useTranslations('adminOps.cancellations.approve');
  const money = useMoney();
  const [refund, setRefund] = useState(toMajorInput(policyMinor));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ refund?: string; note?: string }>({});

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
        const minor = toMinor(refund);
        const found: typeof errors = {};
        if (minor === null || Number.isNaN(minor) || minor < 0 || minor > maxMinor) {
          found.refund = t('errorRefund', { max: money(maxMinor, currency) });
        }
        const changed = minor !== policyMinor;
        if (changed && note.trim().length < 3) found.note = t('errorNote');
        setErrors(found);
        if (Object.keys(found).length > 0 || minor === null) return null;
        return approveCancellationAction({
          cancellationId,
          ...(changed ? { refundMinor: minor } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        });
      }}
    >
      <MoneyField
        id="cancel-refund"
        label={t('refund')}
        hint={t('refundHint', { amount: money(policyMinor, currency) })}
        value={refund}
        onChange={(e) => setRefund(e.target.value)}
        error={errors.refund}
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
