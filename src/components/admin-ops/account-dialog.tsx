'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { saveAccountAction } from '@/app/[locale]/admin/catalog/actions';
import { Field } from '@/components/onboarding/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { PaymentAccount } from '@/lib/api/admin-catalog';
import type { PaymentMethod } from '@/lib/api/admin-finance';
import { ActionDialog } from './action-dialog';
import { TextAreaField, TextField, toInt } from './fields';

const METHODS: PaymentMethod[] = ['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA', 'RAAST', 'OTHER'];

type Errors = Partial<Record<'title' | 'accountName' | 'accountNumber' | 'sortOrder', string>>;

/** Where payers send money (PRD §9). Shown on the payment screen when active. */
export function AccountDialog({ account }: { account?: PaymentAccount }) {
  const t = useTranslations('adminOps.accounts.form');
  const tMethod = useTranslations('adminOps.method');
  const tCommon = useTranslations('adminOps.common');
  const optional = useTranslations('common')('optional');
  const prefix = account ? `acct-${account.id}` : 'acct-new';
  const [method, setMethod] = useState<PaymentMethod>(account?.method ?? 'BANK_TRANSFER');
  const [title, setTitle] = useState(account?.title ?? '');
  const [accountName, setAccountName] = useState(account?.accountName ?? '');
  const [accountNumber, setAccountNumber] = useState(account?.accountNumber ?? '');
  const [iban, setIban] = useState(account?.iban ?? '');
  const [bankName, setBankName] = useState(account?.bankName ?? '');
  const [instructions, setInstructions] = useState(account?.instructions ?? '');
  const [instructionsUr, setInstructionsUr] = useState(account?.instructionsUr ?? '');
  const [sortOrder, setSortOrder] = useState(String(account?.sortOrder ?? 0));
  const [active, setActive] = useState(account?.active ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const bank = method === 'BANK_TRANSFER' || method === 'RAAST';

  return (
    <ActionDialog
      wide
      trigger={
        account ? (
          <>
            <PencilIcon aria-hidden="true" />
            {tCommon('edit')}
          </>
        ) : (
          <>
            <PlusIcon aria-hidden="true" />
            {t('createTrigger')}
          </>
        )
      }
      triggerVariant={account ? 'ghost' : 'default'}
      triggerLabel={account ? t('editTitle', { title: account.title }) : undefined}
      title={account ? t('editTitle', { title: account.title }) : t('createTitle')}
      description={t('description')}
      confirm={tCommon('save')}
      done={t('done')}
      onSubmit={() => {
        const found: Errors = {};
        const order = toInt(sortOrder);
        if (!title.trim()) found.title = tCommon('errorRequired');
        if (!accountName.trim()) found.accountName = tCommon('errorRequired');
        if (!accountNumber.trim()) found.accountNumber = tCommon('errorRequired');
        if (order === null || Number.isNaN(order) || order > 1000)
          found.sortOrder = tCommon('errorWholeNumber');
        setErrors(found);
        if (Object.keys(found).length > 0) return null;
        // Wallets have no IBAN or bank: hidden fields count as empty.
        const ibanValue = bank && iban.trim() ? iban.trim().toUpperCase() : null;
        const bankValue = bank && bankName.trim() ? bankName.trim() : null;
        const fields = {
          method,
          title: title.trim(),
          accountName: accountName.trim(),
          accountNumber: accountNumber.trim(),
          // Empty instructions clear them on update.
          instructions: instructions.trim(),
          instructionsUr: instructionsUr.trim(),
          active,
          sortOrder: order ?? 0,
        };
        return account
          ? saveAccountAction({
              mode: 'update',
              accountId: account.id,
              ...fields,
              // `null` clears a saved value.
              iban: ibanValue,
              bankName: bankValue,
            })
          : saveAccountAction({
              mode: 'create',
              ...fields,
              ...(ibanValue ? { iban: ibanValue } : {}),
              ...(bankValue ? { bankName: bankValue } : {}),
            });
      }}
    >
      <div className="grid gap-md sm:grid-cols-2">
        <Field id={`${prefix}-method`} label={t('method')}>
          <NativeSelect
            id={`${prefix}-method`}
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            {METHODS.map((value) => (
              <option key={value} value={value}>
                {tMethod(value)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <TextField
          id={`${prefix}-title`}
          label={t('title')}
          hint={t('titleHint')}
          dir="auto"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
        />
        <TextField
          id={`${prefix}-name`}
          label={t('accountName')}
          dir="auto"
          maxLength={120}
          value={accountName}
          onChange={(e) => setAccountName(e.target.value)}
          error={errors.accountName}
        />
        <TextField
          id={`${prefix}-number`}
          label={t('accountNumber')}
          dir="ltr"
          maxLength={64}
          autoComplete="off"
          className="font-mono"
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
          error={errors.accountNumber}
        />
        {bank && (
          <>
            <TextField
              id={`${prefix}-iban`}
              label={t('iban')}
              optionalLabel={optional}
              dir="ltr"
              maxLength={34}
              autoComplete="off"
              className="font-mono uppercase"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
            />
            <TextField
              id={`${prefix}-bank`}
              label={t('bankName')}
              optionalLabel={optional}
              dir="auto"
              maxLength={120}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
            />
          </>
        )}
        <TextAreaField
          id={`${prefix}-instructions`}
          label={t('instructions')}
          optionalLabel={optional}
          rows={3}
          maxLength={2000}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
        <TextAreaField
          id={`${prefix}-instructions-ur`}
          label={t('instructionsUr')}
          optionalLabel={optional}
          rows={3}
          maxLength={2000}
          dir="rtl"
          lang="ur"
          value={instructionsUr}
          onChange={(e) => setInstructionsUr(e.target.value)}
        />
        <TextField
          id={`${prefix}-order`}
          label={t('sortOrder')}
          inputMode="numeric"
          dir="ltr"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          error={errors.sortOrder}
        />
        <div className="flex min-h-11 items-center gap-sm self-end">
          <Checkbox
            id={`${prefix}-active`}
            checked={active}
            onCheckedChange={(value) => setActive(value === true)}
          />
          <Label htmlFor={`${prefix}-active`} className="text-body-sm text-ink-1">
            {t('active')}
          </Label>
        </div>
      </div>
    </ActionDialog>
  );
}
