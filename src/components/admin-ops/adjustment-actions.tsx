'use client';

import { CheckIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  decideAdjustmentAction,
  requestAdjustmentAction,
} from '@/app/[locale]/admin/payouts/finance-actions';
import type { TeacherOption } from '@/app/[locale]/admin/catalog/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import {
  ADJUSTMENT_KINDS,
  CORRECTION_ACCOUNTS,
  type AdjustmentKind,
  type CorrectionAccount,
} from '@/lib/api/finance-shared';
import { toMinor } from '@/lib/format';
import { ActionDialog } from './action-dialog';
import { MoneyField, TextAreaField, TextField } from './fields';
import { useMoney } from './money';
import { TeacherPicker } from './teacher-picker';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Line {
  account: CorrectionAccount;
  side: 'debit' | 'credit';
  amount: string;
}

type Errors = Partial<Record<'target' | 'amount' | 'lines' | 'reason', string>>;

/**
 * Asks for a ledger adjustment (PRD §9, AC-26). Nothing posts until a
 * different staff member approves it. Opened from an invoice it starts as a
 * payer credit for that payer.
 */
export function RequestAdjustmentDialog({
  teachers,
  preset,
}: {
  teachers: TeacherOption[];
  preset?: { kind: 'PAYER_CREDIT'; payerId: string; payerName: string };
}) {
  const t = useTranslations('finance.adjustments.request');
  const tKind = useTranslations('finance.adjustmentKind');
  const tAccount = useTranslations('adminOps.ledgerAccount');
  const tCommon = useTranslations('adminOps.common');
  const money = useMoney();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [kind, setKind] = useState<AdjustmentKind>(preset?.kind ?? 'TEACHER_CLAWBACK');
  const [teacherId, setTeacherId] = useState('');
  const [payerId, setPayerId] = useState(preset?.payerId ?? '');
  const [amount, setAmount] = useState('');
  const [lines, setLines] = useState<Line[]>([
    { account: 'PLATFORM_CASH', side: 'debit', amount: '' },
    { account: 'PLATFORM_REVENUE', side: 'credit', amount: '' },
  ]);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const setLine = (index: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  const signed = lines.map((line) => {
    const minor = toMinor(line.amount);
    if (minor === null || Number.isNaN(minor) || minor < 1) return null;
    return { account: line.account, amountMinor: line.side === 'debit' ? minor : -minor };
  });
  const debits = signed.reduce((sum, l) => sum + (l && l.amountMinor > 0 ? l.amountMinor : 0), 0);
  const credits = signed.reduce((sum, l) => sum + (l && l.amountMinor < 0 ? -l.amountMinor : 0), 0);

  return (
    <ActionDialog
      trigger={
        <>
          <PlusIcon aria-hidden="true" />
          {preset ? t('triggerCredit') : t('trigger')}
        </>
      }
      triggerVariant={preset ? 'outline' : 'default'}
      wide
      title={t('title')}
      description={t('description')}
      confirm={t('confirm')}
      done={t('done')}
      onDone={() => {
        setKey(crypto.randomUUID());
        setAmount('');
        setReason('');
      }}
      onSubmit={() => {
        const found: Errors = {};
        if (reason.trim().length < 3) found.reason = tCommon('errorReason');
        const minor = toMinor(amount) ?? Number.NaN;
        if (kind === 'CORRECTION') {
          if (signed.some((line) => line === null)) found.lines = t('errorLineAmount');
          else if (debits !== credits) found.lines = t('errorBalance');
        } else if (Number.isNaN(minor) || minor < 1) {
          found.amount = tCommon('errorAmount');
        }
        if ((kind === 'TEACHER_CLAWBACK' || kind === 'TEACHER_CREDIT') && !teacherId) {
          found.target = t('errorTeacher');
        }
        if (kind === 'PAYER_CREDIT' && !UUID.test(payerId.trim())) found.target = t('errorPayer');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        const text = reason.trim();
        if (kind === 'CORRECTION') {
          return requestAdjustmentAction({
            kind,
            lines: signed.filter((line) => line !== null),
            reason: text,
            idempotencyKey: key,
          });
        }
        if (kind === 'PAYER_CREDIT') {
          return requestAdjustmentAction({
            kind,
            payerId: payerId.trim(),
            amountMinor: minor,
            reason: text,
            idempotencyKey: key,
          });
        }
        return requestAdjustmentAction({
          kind,
          teacherId,
          amountMinor: minor,
          reason: text,
          idempotencyKey: key,
        });
      }}
    >
      {!preset && (
        <fieldset className="space-y-sm">
          <legend className="mb-xs text-body-sm font-medium text-ink-2">{t('kind')}</legend>
          <div className="grid gap-xs sm:grid-cols-2">
            {ADJUSTMENT_KINDS.map((value) => (
              <label
                key={value}
                className="flex cursor-pointer gap-sm rounded-lg border border-rule p-sm has-checked:border-green has-checked:bg-green-tint"
              >
                <input
                  type="radio"
                  name="adjustment-kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => {
                    setKind(value);
                    setErrors({});
                  }}
                  className="mt-1 size-4 accent-[var(--green)]"
                />
                <span>
                  <span className="block text-body-sm font-medium text-ink-1">{tKind(value)}</span>
                  <span className="text-body-sm text-ink-3">{t(`kindHint.${value}`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {(kind === 'TEACHER_CLAWBACK' || kind === 'TEACHER_CREDIT') && (
        <TeacherPicker
          id="adjustment-teacher"
          label={t('teacher')}
          initial={teachers}
          value={teacherId}
          onChange={setTeacherId}
          error={errors.target}
        />
      )}
      {kind === 'PAYER_CREDIT' &&
        (preset ? (
          <p className="rounded-lg bg-paper-sunken px-sm py-xs text-body-sm text-ink-2">
            {t('payerPreset', { name: preset.payerName })}
          </p>
        ) : (
          <TextField
            id="adjustment-payer"
            label={t('payer')}
            hint={t('payerHint')}
            dir="ltr"
            autoComplete="off"
            value={payerId}
            onChange={(e) => setPayerId(e.target.value)}
            error={errors.target}
          />
        ))}

      {kind === 'CORRECTION' ? (
        <fieldset className="space-y-sm">
          <legend className="mb-xs text-body-sm font-medium text-ink-2">{t('lines')}</legend>
          <ul className="space-y-xs">
            {lines.map((line, index) => (
              <li key={index} className="grid grid-cols-[1fr_auto_8rem_auto] items-end gap-xs">
                <Field id={`adj-line-${index}-account`} label={t('account')}>
                  <NativeSelect
                    id={`adj-line-${index}-account`}
                    value={line.account}
                    onChange={(e) =>
                      setLine(index, { account: e.target.value as CorrectionAccount })
                    }
                  >
                    {CORRECTION_ACCOUNTS.map((account) => (
                      <option key={account} value={account}>
                        {tAccount(account)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field id={`adj-line-${index}-side`} label={t('side')}>
                  <NativeSelect
                    id={`adj-line-${index}-side`}
                    value={line.side}
                    onChange={(e) => setLine(index, { side: e.target.value as Line['side'] })}
                  >
                    <option value="debit">{t('debit')}</option>
                    <option value="credit">{t('credit')}</option>
                  </NativeSelect>
                </Field>
                <MoneyField
                  id={`adj-line-${index}-amount`}
                  label={tCommon('amount')}
                  value={line.amount}
                  onChange={(e) => setLine(index, { amount: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('removeLine')}
                  disabled={lines.length <= 2}
                  onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lines.length >= 10}
              onClick={() =>
                setLines((current) => [
                  ...current,
                  { account: 'PLATFORM_CASH', side: 'debit', amount: '' },
                ])
              }
            >
              <PlusIcon aria-hidden="true" />
              {t('addLine')}
            </Button>
            <p className="text-body-sm text-ink-3" aria-live="polite">
              {t('totals', { debits: money(debits), credits: money(credits) })}
            </p>
          </div>
          {errors.lines && <p className="text-body-sm text-danger">{errors.lines}</p>}
        </fieldset>
      ) : (
        <MoneyField
          id="adjustment-amount"
          label={tCommon('amount')}
          hint={t(`amountHint.${kind}`)}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
        />
      )}
      <TextAreaField
        id="adjustment-reason"
        label={t('reason')}
        hint={t('reasonHint')}
        rows={3}
        maxLength={1000}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={errors.reason}
      />
    </ActionDialog>
  );
}

/** The second pair of eyes: posts the journal and its balance effects. */
export function ApproveAdjustmentDialog({
  adjustmentId,
  summary,
}: {
  adjustmentId: string;
  summary: string;
}) {
  const t = useTranslations('finance.adjustments.approve');
  const [key] = useState(() => crypto.randomUUID());
  const [note, setNote] = useState('');
  return (
    <ActionDialog
      trigger={
        <>
          <CheckIcon aria-hidden="true" />
          {t('trigger')}
        </>
      }
      triggerVariant="default"
      triggerSize="sm"
      title={t('title')}
      description={t('description', { summary })}
      confirm={t('confirm')}
      done={t('done')}
      onSubmit={() =>
        decideAdjustmentAction({
          action: 'approve',
          adjustmentId,
          idempotencyKey: key,
          ...(note.trim() ? { note: note.trim() } : {}),
        })
      }
    >
      <TextAreaField
        id={`approve-note-${adjustmentId}`}
        label={t('note')}
        optionalLabel={t('optional')}
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </ActionDialog>
  );
}

export function RejectAdjustmentDialog({ adjustmentId }: { adjustmentId: string }) {
  const t = useTranslations('finance.adjustments.reject');
  return (
    <ReasonDialog
      trigger={t('trigger')}
      triggerSize="sm"
      title={t('title')}
      description={t('description')}
      label={t('label')}
      confirm={t('confirm')}
      done={t('done')}
      destructive
      onConfirm={(reason) => decideAdjustmentAction({ action: 'reject', adjustmentId, reason })}
    />
  );
}

/** The requester withdraws their own request. */
export function CancelAdjustmentButton({ adjustmentId }: { adjustmentId: string }) {
  const t = useTranslations('finance.adjustments');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await decideAdjustmentAction({ action: 'cancel', adjustmentId });
          if (result.ok) toast.success(t('cancelled'));
          else toast.error(problem(result.error));
        })
      }
    >
      {t('cancel')}
    </Button>
  );
}
