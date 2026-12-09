'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { submitProofAction } from '@/app/[locale]/app/(learner)/invoices/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { PaymentMethod } from '@/lib/api/invoices';
import { zonedLocalToIso } from '@/lib/time';
import { FileDrop, type DroppedFile } from './file-drop';
import { useZoned } from './use-zoned';

const REF = /^[\w./-]{3,64}$/;

type Errors = Partial<Record<'method' | 'ref' | 'paidAt' | 'proof', string>>;

interface PaymentFormProps {
  invoiceId: string;
  totalMinor: number;
  /** Platform accounts the payer may have sent the money to (for reconciliation). */
  accounts?: { id: string; title: string; method: PaymentMethod }[];
  currency: string;
  methods: PaymentMethod[];
  viewerTimezone: string;
  /** "YYYY-MM-DDTHH:mm" now, in the viewer's zone: the latest a payment can be dated. */
  nowLocal: string;
  /** The same, 180 days back: the API refuses older payment dates. */
  oldestLocal: string;
}

/**
 * "I have paid": the payer reports a transfer they already made, with the
 * receipt. The amount is fixed to the invoice total because the API only
 * accepts exact payments; finance then checks the funds arrived.
 */
export function PaymentForm({
  invoiceId,
  totalMinor,
  accounts = [],
  currency,
  methods,
  viewerTimezone,
  nowLocal,
  oldestLocal,
}: PaymentFormProps) {
  const t = useTranslations('learner.pay');
  const tMethod = useTranslations('learner.paymentMethod');
  const problem = useProblemMessage();
  const z = useZoned(viewerTimezone);
  const id = useId();
  const [method, setMethod] = useState<PaymentMethod | ''>(methods.length === 1 ? methods[0]! : '');
  const [ref, setRef] = useState('');
  const [accountId, setAccountId] = useState(accounts.length === 1 ? accounts[0]!.id : '');
  const tFinance = useTranslations('finance.pay');
  const [paidAt, setPaidAt] = useState('');
  const [files, setFiles] = useState<DroppedFile[]>([]);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string>();
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(undefined);
    const next: Errors = {};
    const reference = ref.trim();
    if (!method) next.method = t('methodRequired');
    if (!REF.test(reference)) next.ref = t('refInvalid');
    const paidIso = paidAt ? zonedLocalToIso(paidAt, viewerTimezone) : null;
    if (!paidIso) next.paidAt = t('paidAtRequired');
    else if (paidAt > nowLocal) next.paidAt = t('paidAtFuture');
    else if (paidAt < oldestLocal) next.paidAt = t('paidAtOld');
    if (files.length === 0) next.proof = t('proofRequired');
    setErrors(next);
    if (Object.keys(next).length > 0 || !method || !paidIso || !files[0]) return;

    const body = {
      invoiceId,
      method,
      transactionRef: reference,
      amountMinor: totalMinor,
      paidAt: paidIso,
      proofFileId: files[0].id,
      note: note.trim() || undefined,
      paymentAccountId: accountId || undefined,
    };
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    const idempotencyKey = attempt.current.key;
    startTransition(async () => {
      const result = await submitProofAction({ ...body, idempotencyKey });
      if (!result.ok) {
        setFailure(problem(result.error));
        return;
      }
      toast.success(t('sent'));
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-md">
      <div className="flex flex-wrap items-baseline justify-between gap-sm rounded-lg bg-green-tint px-md py-sm">
        <span className="text-body-sm text-ink-2">{t('amountLabel')}</span>
        <span className="tabular text-h3 font-medium text-ink-1">
          {z.money(totalMinor, currency)}
        </span>
        <span className="basis-full text-body-sm text-ink-3">{t('amountHint')}</span>
      </div>

      <div className="grid gap-md sm:grid-cols-2">
        <Field id={`${id}-method`} label={t('method')} error={errors.method}>
          <NativeSelect
            id={`${id}-method`}
            value={method}
            aria-invalid={Boolean(errors.method)}
            aria-describedby={describedBy(`${id}-method`, { error: errors.method })}
            onChange={(event) => setMethod(event.target.value as PaymentMethod | '')}
          >
            <option value="">{t('methodChoose')}</option>
            {methods.map((option) => (
              <option key={option} value={option}>
                {tMethod(option)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id={`${id}-ref`} label={t('ref')} hint={t('refHint')} error={errors.ref}>
          <Input
            id={`${id}-ref`}
            value={ref}
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            maxLength={64}
            className="tabular"
            aria-invalid={Boolean(errors.ref)}
            aria-describedby={describedBy(`${id}-ref`, { error: errors.ref, hint: t('refHint') })}
            onChange={(event) => setRef(event.target.value)}
          />
        </Field>
      </div>

      {accounts.length > 1 && (
        <Field id={`${id}-account`} label={tFinance('sentTo')} hint={tFinance('sentToHint')}>
          <NativeSelect
            id={`${id}-account`}
            value={accountId}
            onChange={(event) => {
              setAccountId(event.target.value);
              const chosen = accounts.find((account) => account.id === event.target.value);
              if (chosen && methods.includes(chosen.method)) setMethod(chosen.method);
            }}
          >
            <option value="">{tFinance('sentToUnknown')}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}

      <Field id={`${id}-paid`} label={t('paidAt')} hint={t('paidAtHint')} error={errors.paidAt}>
        <Input
          id={`${id}-paid`}
          type="datetime-local"
          value={paidAt}
          min={oldestLocal}
          max={nowLocal}
          className="max-w-xs tabular"
          aria-invalid={Boolean(errors.paidAt)}
          aria-describedby={describedBy(`${id}-paid`, {
            error: errors.paidAt,
            hint: t('paidAtHint'),
          })}
          onChange={(event) => setPaidAt(event.target.value)}
        />
      </Field>

      <fieldset className="space-y-1.5">
        <legend className="text-body-sm font-medium text-ink-2">{t('proof')}</legend>
        <FileDrop
          purpose="PAYMENT_PROOF"
          files={files}
          onChange={setFiles}
          max={1}
          label={t('proofAdd')}
          disabled={pending}
          invalid={Boolean(errors.proof)}
        />
        {errors.proof && <p className="text-body-sm text-danger">{errors.proof}</p>}
      </fieldset>

      <Field id={`${id}-note`} label={t('note')} optionalLabel={t('optional')}>
        <Textarea
          id={`${id}-note`}
          rows={2}
          maxLength={1000}
          dir="auto"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </Field>

      {failure && (
        <p role="alert" className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">
          {failure}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-sm">
        <Button type="submit" disabled={pending}>
          {pending ? t('sending') : t('submit')}
        </Button>
        <p className="text-body-sm text-ink-3">{t('afterSubmit')}</p>
      </div>
    </form>
  );
}
