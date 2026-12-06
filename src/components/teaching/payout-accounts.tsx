'use client';

import { BadgeCheckIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  addPayoutAccountAction,
  makeDefaultPayoutAccountAction,
} from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

const METHODS = ['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA'] as const;
type Method = (typeof METHODS)[number];
const ACCOUNT_NUMBER = /^[A-Z0-9+]{6,34}$/;

export interface PayoutAccountItem {
  id: string;
  method: Method;
  accountTitle: string;
  accountLast4: string;
  bankName: string | null;
  isDefault: boolean;
  verifiedAt: string | null;
}

/**
 * Where withdrawals are paid (PRD §17). Accounts are added, never edited:
 * a changed account is a new one, made the default. The Ustad is emailed on
 * every change, so a takeover can't move payouts silently.
 */
export function PayoutAccounts({ accounts }: { accounts: PayoutAccountItem[] }) {
  const t = useTranslations('teaching.payoutAccounts');
  const tMethod = useTranslations('enums.payoutMethod');
  const problem = useProblemMessage();
  const [adding, setAdding] = useState(accounts.length === 0);
  const [method, setMethod] = useState<Method>('BANK_TRANSFER');
  const [title, setTitle] = useState('');
  const [number, setNumber] = useState('');
  const [bank, setBank] = useState('');
  const [makeDefault, setMakeDefault] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; number?: string; bank?: string }>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [switching, setSwitching] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanNumber = number.replace(/[\s-]/g, '').toUpperCase();
    const found: typeof errors = {};
    if (title.trim().length < 2) found.title = t('titleRequired');
    if (!ACCOUNT_NUMBER.test(cleanNumber)) found.number = t('numberInvalid');
    if (method === 'BANK_TRANSFER' && bank.trim().length < 2) found.bank = t('bankRequired');
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length > 0) return;
    startTransition(async () => {
      const result = await addPayoutAccountAction({
        method,
        accountTitle: title.trim(),
        accountNumber: cleanNumber,
        bankName: method === 'BANK_TRANSFER' ? bank.trim() : undefined,
        makeDefault: accounts.length === 0 ? undefined : makeDefault,
      });
      if (!result.ok) {
        setFormError(problem(result.error));
        return;
      }
      setTitle('');
      setNumber('');
      setBank('');
      setMakeDefault(false);
      setAdding(false);
      toast.success(t('added'));
    });
  };

  const choose = (accountId: string) => {
    setSwitching(accountId);
    startTransition(async () => {
      const result = await makeDefaultPayoutAccountAction({ accountId });
      setSwitching(null);
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('defaultChanged'));
    });
  };

  return (
    <section
      id="payout-accounts"
      aria-labelledby="payout-accounts-title"
      className="scroll-mt-24 rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <header className="mb-md flex flex-wrap items-end justify-between gap-sm">
        <div className="space-y-0.5">
          <h2 id="payout-accounts-title" className="headline text-h3">
            {t('title')}
          </h2>
          <p className="text-body-sm text-ink-3">{t('body')}</p>
        </div>
        {!adding && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <PlusIcon aria-hidden="true" />
            {t('add')}
          </Button>
        )}
      </header>

      {accounts.length === 0 ? (
        <p className="mb-md rounded-xl bg-gold-tint p-sm text-body-sm text-ink-1">{t('empty')}</p>
      ) : (
        <ul className="mb-md divide-y divide-rule">
          {accounts.map((account) => (
            <li
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-sm py-sm"
            >
              <div className="min-w-0">
                <p className="text-body-sm font-medium text-ink-1">
                  {account.bankName ?? tMethod(account.method)}
                  <span className="tabular text-ink-3"> ·••• {account.accountLast4}</span>
                </p>
                <p className="truncate text-body-sm text-ink-2" dir="auto">
                  {account.accountTitle}
                  {account.bankName && (
                    <span className="text-ink-3"> · {tMethod(account.method)}</span>
                  )}
                </p>
                {account.verifiedAt && (
                  <p className="inline-flex items-center gap-1 text-label text-ok">
                    <BadgeCheckIcon aria-hidden="true" className="size-3.5" />
                    {t('verified')}
                  </p>
                )}
              </div>
              {account.isDefault ? (
                <span className="rounded-full bg-green-tint px-2 py-0.5 text-label font-medium text-green">
                  {t('default')}
                </span>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => choose(account.id)}
                >
                  {switching === account.id ? t('switching') : t('makeDefault')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <form onSubmit={submit} noValidate className="space-y-sm border-t border-rule pt-md">
          <h3 className="text-body font-medium text-ink-1">{t('addTitle')}</h3>
          <Field id="pa-method" label={t('method')}>
            <NativeSelect
              id="pa-method"
              value={method}
              onChange={(e) => {
                setMethod(e.target.value as Method);
                setErrors({});
              }}
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {tMethod(m)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="pa-title" label={t('accountTitle')} error={errors.title}>
            <Input
              id="pa-title"
              dir="auto"
              autoComplete="name"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={describedBy('pa-title', { error: errors.title })}
            />
          </Field>
          <Field
            id="pa-number"
            label={method === 'BANK_TRANSFER' ? t('iban') : t('wallet')}
            hint={method === 'BANK_TRANSFER' ? t('ibanHint') : t('walletHint')}
            error={errors.number}
          >
            <Input
              id="pa-number"
              dir="ltr"
              inputMode={method === 'BANK_TRANSFER' ? 'text' : 'tel'}
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="tabular"
              aria-invalid={errors.number ? true : undefined}
              aria-describedby={describedBy('pa-number', { error: errors.number, hint: 'hint' })}
            />
          </Field>
          {method === 'BANK_TRANSFER' && (
            <Field id="pa-bank" label={t('bankName')} error={errors.bank}>
              <Input
                id="pa-bank"
                dir="auto"
                maxLength={120}
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                aria-invalid={errors.bank ? true : undefined}
                aria-describedby={describedBy('pa-bank', { error: errors.bank })}
              />
            </Field>
          )}
          {accounts.length > 0 && (
            <label className="flex items-center gap-sm text-body-sm text-ink-1">
              <Checkbox
                checked={makeDefault}
                onCheckedChange={(value) => setMakeDefault(value === true)}
              />
              {t('makeDefaultNew')}
            </label>
          )}
          <p className="text-body-sm text-ink-3">{t('emailNote')}</p>
          {formError && (
            <p role="alert" className="text-body-sm text-danger">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-sm">
            {accounts.length > 0 && (
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                {t('cancel')}
              </Button>
            )}
            <Button type="submit" disabled={pending}>
              {pending && !switching ? t('saving') : t('save')}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
