'use client';

import { BanknoteIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { withdrawAction } from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import { useRouter } from '@/i18n/navigation';

export interface AccountOption {
  id: string;
  label: string;
  isDefault: boolean;
}

/**
 * Withdraws the whole available balance (PRD §17). One idempotency key per
 * attempt: a retry after a timeout reuses it, so the payout is made once.
 */
export function WithdrawPanel({
  availableMinor,
  minPayoutMinor,
  currency,
  accounts,
  hasOpenPayout,
}: {
  availableMinor: number;
  minPayoutMinor: number;
  currency: string;
  accounts: AccountOption[];
  hasOpenPayout: boolean;
}) {
  const t = useTranslations('teaching.withdraw');
  const tCommon = useTranslations('common');
  const format = useFormatter();
  const problem = useProblemMessage();
  const router = useRouter();
  const defaultId = (accounts.find((a) => a.isDefault) ?? accounts[0])?.id ?? '';
  const [chosen, setChosen] = useState<string | null>(null);
  // An account added or made default after load is picked up; a stale choice falls back.
  const accountId = chosen && accounts.some((a) => a.id === chosen) ? chosen : defaultId;
  const setAccountId = setChosen;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ key: string; amount: number; account: string } | null>(null);
  const money = (minor: number) =>
    format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });

  const belowMinimum = availableMinor < minPayoutMinor;
  const blocked = availableMinor <= 0 || belowMinimum || accounts.length === 0;

  const confirm = () => {
    // A new key only when the amount or account differs from the last attempt.
    const last = attempt.current;
    const current =
      last && last.amount === availableMinor && last.account === accountId
        ? last
        : { key: crypto.randomUUID(), amount: availableMinor, account: accountId };
    attempt.current = current;
    const { key } = current;
    startTransition(async () => {
      const result = await withdrawAction({
        payoutAccountId: accountId,
        amountMinor: availableMinor,
        idempotencyKey: key,
      });
      if (!result.ok) {
        if (result.error.code === 'balance-changed') {
          const fresh = Number(result.error.details?.availableMinor);
          setError(
            Number.isFinite(fresh)
              ? t('balanceChanged', { amount: money(fresh) })
              : problem(result.error),
          );
          attempt.current = null;
          router.refresh();
          return;
        }
        if (result.error.code === 'below-minimum-payout') {
          setError(t('belowMinimum', { amount: money(minPayoutMinor) }));
          return;
        }
        setError(problem(result.error));
        return;
      }
      attempt.current = null;
      setOpen(false);
      toast.success(t('requested', { amount: money(result.data.amountMinor) }));
    });
  };

  return (
    <section
      aria-labelledby="withdraw-title"
      className="flex flex-col gap-md rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <div className="space-y-0.5">
        <h2 id="withdraw-title" className="headline text-h3">
          {t('title')}
        </h2>
        <p className="text-body-sm text-ink-3">{t('body', { amount: money(minPayoutMinor) })}</p>
      </div>
      {accounts.length > 0 ? (
        <Field id="withdraw-account" label={t('account')}>
          <NativeSelect
            id="withdraw-account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : (
        <p className="rounded-xl bg-gold-tint p-sm text-body-sm text-ink-1">
          {t('noAccount')}{' '}
          <a href="#payout-accounts" className="text-green underline underline-offset-4">
            {t('addAccount')}
          </a>
        </p>
      )}
      {belowMinimum && availableMinor > 0 && (
        <p className="text-body-sm text-ink-2">
          {t('belowMinimum', { amount: money(minPayoutMinor) })}
        </p>
      )}
      {hasOpenPayout && <p className="text-body-sm text-ink-3">{t('openPayout')}</p>}
      <Button
        size="lg"
        disabled={blocked || pending}
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        <BanknoteIcon aria-hidden="true" />
        {t('cta', { amount: money(Math.max(0, availableMinor)) })}
      </Button>
      {error && !open && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={tCommon('close')} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('confirmTitle', { amount: money(availableMinor) })}</DialogTitle>
            <DialogDescription>
              {t('confirmBody', { account: accounts.find((a) => a.id === accountId)?.label ?? '' })}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={confirm} disabled={pending}>
              {pending ? t('sending') : t('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
