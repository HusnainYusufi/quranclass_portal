'use client';

import { BanknoteIcon, SmartphoneIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { setPayoutAccountAction } from '@/app/[locale]/app/application/actions';
import { describedBy, Field } from '@/components/onboarding/field';
import { Input } from '@/components/ui/input';
import { PAYOUT_METHODS, type PayoutMethod } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { StepFooter, StepFrame, useStepAction, useWizard } from './wizard-context';

type Draft = {
  method: PayoutMethod;
  accountTitle: string;
  accountNumber: string;
  bankName: string;
};
type Errors = Partial<Record<keyof Draft, string>>;

const ACCOUNT = /^[A-Z0-9+]{6,34}$/;

/** Step 6: where earnings are paid. The full number is stored encrypted and never shown again. */
export function PayoutStep() {
  const t = useTranslations('application.payout');
  const tMethod = useTranslations('enums.payoutMethod');
  const { app, goNext } = useWizard();
  const { pending, error, run } = useStepAction();
  const saved = app.payoutAccount;
  const [draft, setDraft] = useState<Draft>({
    method: saved?.method ?? 'BANK_TRANSFER',
    accountTitle: saved?.accountTitle ?? '',
    accountNumber: '',
    bankName: saved?.bankName ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const bank = draft.method === 'BANK_TRANSFER';

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A saved account needs no new number unless the applicant wants to change it.
    if (saved && !draft.accountNumber && draft.method === saved.method) {
      goNext();
      return;
    }
    const found: Errors = {};
    const number = draft.accountNumber.replace(/[\s-]/g, '').toUpperCase();
    if (draft.accountTitle.trim().length < 2) found.accountTitle = t('errorTitle');
    if (!ACCOUNT.test(number)) found.accountNumber = t(bank ? 'errorIban' : 'errorWallet');
    if (bank && draft.bankName.trim().length < 2) found.bankName = t('errorBank');
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`payout-${first}`)?.focus();
      return;
    }
    run(
      () =>
        setPayoutAccountAction({
          id: app.id,
          account: {
            method: draft.method,
            accountTitle: draft.accountTitle.trim(),
            accountNumber: number,
            ...(bank ? { bankName: draft.bankName.trim() } : {}),
          },
        }),
      () => {
        set('accountNumber', '');
        goNext();
      },
    );
  };

  const aria = (key: keyof Draft, hint?: string) => ({
    id: `payout-${key}`,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': describedBy(`payout-${key}`, { error: errors[key], hint }),
  });

  const numberHint = saved
    ? t('savedNumber', { last4: saved.accountLast4 })
    : t(bank ? 'ibanHint' : 'walletHint');

  return (
    <form onSubmit={onSubmit} noValidate>
      <StepFrame
        title={t('title')}
        description={t('description')}
        footer={<StepFooter pending={pending} error={error} saves />}
      >
        <fieldset className="space-y-1.5">
          <legend className="mb-1.5 text-body-sm font-medium text-ink-2">{t('method')}</legend>
          <div className="grid gap-sm sm:grid-cols-3">
            {PAYOUT_METHODS.map((method) => {
              const checked = draft.method === method;
              const Icon = method === 'BANK_TRANSFER' ? BanknoteIcon : SmartphoneIcon;
              return (
                <label
                  key={method}
                  className={cn(
                    'flex min-h-14 cursor-pointer items-center gap-sm rounded-xl border px-md py-sm transition-colors',
                    'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                    checked
                      ? 'border-green bg-green-tint'
                      : 'border-rule-strong hover:border-ink-3',
                  )}
                >
                  <input
                    type="radio"
                    name="payout-method"
                    value={method}
                    checked={checked}
                    onChange={() => set('method', method)}
                    className="sr-only"
                  />
                  <Icon
                    aria-hidden="true"
                    className={cn('size-5', checked ? 'text-green-strong' : 'text-ink-3')}
                  />
                  <span className="text-body-sm font-medium text-ink-1">{tMethod(method)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="grid gap-md sm:grid-cols-2">
          <Field
            id="payout-accountTitle"
            label={t('accountTitle')}
            hint={t('accountTitleHint')}
            error={errors.accountTitle}
          >
            <Input
              {...aria('accountTitle', 'hint')}
              dir="auto"
              autoComplete="name"
              value={draft.accountTitle}
              onChange={(e) => set('accountTitle', e.target.value)}
            />
          </Field>
          <Field
            id="payout-accountNumber"
            label={t(bank ? 'iban' : 'wallet')}
            hint={numberHint}
            error={errors.accountNumber}
          >
            <Input
              {...aria('accountNumber', 'hint')}
              dir="ltr"
              autoComplete="off"
              inputMode={bank ? 'text' : 'tel'}
              placeholder={bank ? 'PK36SCBL0000001123456702' : '03001234567'}
              className="text-start tabular uppercase rtl:text-end"
              value={draft.accountNumber}
              onChange={(e) => set('accountNumber', e.target.value)}
            />
          </Field>
          {bank && (
            <Field id="payout-bankName" label={t('bankName')} error={errors.bankName}>
              <Input
                {...aria('bankName')}
                dir="auto"
                value={draft.bankName}
                onChange={(e) => set('bankName', e.target.value)}
              />
            </Field>
          )}
        </div>
        <p className="text-body-sm text-ink-3">{t('privacy')}</p>
      </StepFrame>
    </form>
  );
}
