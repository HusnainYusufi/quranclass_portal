import type { Metadata } from 'next';
import { ScaleIcon, TriangleAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Block } from '@/components/admin-ops/facts';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager } from '@/components/admin-ops/nav';
import { one, uuidParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  getTrialBalance,
  JOURNAL_KINDS,
  listJournals,
  type JournalKind,
} from '@/lib/api/admin-finance';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('ledger') };
}

/** Trial balance, what Ustads are owed, and the journal list (ARCHITECTURE §5.5). */
async function Ledger({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('ledger.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('ledger')} />;
  }
  const t = await getTranslations('adminOps.ledger');
  const tAccount = await getTranslations('adminOps.ledgerAccount');
  const tKind = await getTranslations('adminOps.journalKind');
  const format = await getFormatter();
  const params = await searchParams;
  const kindParam = one(params.kind);
  const kind = JOURNAL_KINDS.find((k) => k === kindParam) as JournalKind | undefined;
  const referenceId = uuidParam(params.referenceId);
  const cursor = one(params.cursor);
  const [trial, journals] = await Promise.all([
    getTrialBalance(),
    listJournals({ kind, referenceId, cursor, limit: 25 }),
  ]);
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const balanced = trial.totalMinor === 0;
  const totals = trial.accounts.reduce(
    (sum, a) => ({ debit: sum.debit + a.debitMinor, credit: sum.credit + a.creditMinor }),
    { debit: 0, credit: 0 },
  );

  return (
    <>
      <ModuleHeader module="payments" current="ledger" viewer={viewer} />
      <Hint>{t('appendOnly')}</Hint>

      <div className="grid gap-md xl:grid-cols-[1.6fr_1fr]">
        <Block
          title={t('trialTitle')}
          tone={balanced ? 'plain' : 'bad'}
          actions={
            <span
              className={
                balanced
                  ? 'inline-flex items-center gap-1.5 text-body-sm text-ok'
                  : 'inline-flex items-center gap-1.5 text-body-sm font-medium text-danger'
              }
              role={balanced ? undefined : 'alert'}
            >
              {balanced ? (
                <ScaleIcon aria-hidden="true" className="size-4" />
              ) : (
                <TriangleAlertIcon aria-hidden="true" className="size-4" />
              )}
              {balanced
                ? t('balanced')
                : t('unbalanced', {
                    amount: format.number(trial.totalMinor / 100, {
                      style: 'currency',
                      currency: trial.currency,
                    }),
                  })}
            </span>
          }
        >
          <div className="-mx-md overflow-x-auto px-md sm:-mx-lg sm:px-lg">
            <table className="w-full min-w-[32rem] text-body-sm">
              <caption className="sr-only">{t('trialTitle')}</caption>
              <thead className="text-ink-3">
                <tr className="border-b border-rule">
                  <th scope="col" className="py-sm pe-md text-start font-medium">
                    {t('account')}
                  </th>
                  <th scope="col" className="px-md py-sm text-end font-medium">
                    {t('debit')}
                  </th>
                  <th scope="col" className="px-md py-sm text-end font-medium">
                    {t('credit')}
                  </th>
                  <th scope="col" className="py-sm ps-md text-end font-medium">
                    {t('balance')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {trial.accounts.map((a) => (
                  <tr key={a.account}>
                    <th scope="row" className="py-sm pe-md text-start font-normal text-ink-1">
                      {tAccount(a.account)}
                    </th>
                    <td className="px-md py-sm text-end text-ink-2">
                      <Money minor={a.debitMinor} currency={trial.currency} />
                    </td>
                    <td className="px-md py-sm text-end text-ink-2">
                      <Money minor={a.creditMinor} currency={trial.currency} />
                    </td>
                    <td className="py-sm ps-md text-end font-medium text-ink-1">
                      <Money minor={a.balanceMinor} currency={trial.currency} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-rule-strong font-medium">
                  <th scope="row" className="py-sm pe-md text-start">
                    {t('total')}
                  </th>
                  <td className="px-md py-sm text-end">
                    <Money minor={totals.debit} currency={trial.currency} />
                  </td>
                  <td className="px-md py-sm text-end">
                    <Money minor={totals.credit} currency={trial.currency} />
                  </td>
                  <td
                    className={
                      balanced ? 'py-sm ps-md text-end' : 'py-sm ps-md text-end text-danger'
                    }
                  >
                    <Money minor={trial.totalMinor} currency={trial.currency} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Block>

        <Block title={t('payablesTitle')}>
          {trial.teacherPayables.length === 0 ? (
            <p className="text-body-sm text-ink-3">{t('payablesEmpty')}</p>
          ) : (
            <ul className="divide-y divide-rule">
              {trial.teacherPayables.map((p) => (
                <li key={p.teacherId} className="flex items-baseline justify-between gap-md py-sm">
                  <span className="text-body-sm text-ink-1" dir="auto">
                    {p.displayName ?? p.teacherId.slice(0, 8)}
                  </span>
                  <Money
                    minor={p.owedMinor}
                    currency={trial.currency}
                    className="text-body-sm font-medium"
                  />
                </li>
              ))}
            </ul>
          )}
        </Block>
      </div>

      <section aria-labelledby="journals" className="mt-xl">
        <h2 id="journals" className="mb-sm text-body font-medium text-ink-1">
          {t('journalsTitle')}
        </h2>
        <form
          method="get"
          className="mb-md grid gap-sm rounded-2xl border border-rule bg-paper-raised p-md sm:grid-cols-[14rem_1fr_auto] sm:items-end"
        >
          <div className="space-y-1.5">
            <Label htmlFor="ledger-kind" className="text-body-sm text-ink-2">
              {t('kind')}
            </Label>
            <NativeSelect id="ledger-kind" name="kind" defaultValue={kind ?? ''}>
              <option value="">{t('allKinds')}</option>
              {JOURNAL_KINDS.map((k) => (
                <option key={k} value={k}>
                  {tKind(k)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ledger-ref" className="text-body-sm text-ink-2">
              {t('referenceId')}
            </Label>
            <Input
              id="ledger-ref"
              name="referenceId"
              dir="ltr"
              defaultValue={referenceId ?? ''}
              placeholder={t('referencePlaceholder')}
              autoComplete="off"
            />
          </div>
          <Button type="submit" variant="outline">
            {t('filter')}
          </Button>
        </form>

        {journals.items.length === 0 ? (
          <p className="rounded-2xl border border-rule bg-paper-raised p-md text-body-sm text-ink-3">
            {t('emptyJournals')}
          </p>
        ) : (
          <ol aria-label={t('journalsCaption')} className="space-y-sm">
            {journals.items.map((j) => (
              <li key={j.id} className="rounded-2xl border border-rule bg-paper-raised p-md">
                <div className="flex flex-wrap items-baseline justify-between gap-sm">
                  <p className="font-medium text-ink-1">{tKind(j.kind)}</p>
                  <p className="tabular text-body-sm text-ink-3">{when(j.createdAt)}</p>
                </div>
                <p className="mt-0.5 text-body-sm text-ink-3">
                  <span>{j.referenceType}</span>{' '}
                  <span className="font-mono" dir="ltr">
                    {j.referenceId}
                  </span>
                  {j.memo && (
                    <>
                      {' · '}
                      <span dir="auto">{j.memo}</span>
                    </>
                  )}
                </p>
                <table className="mt-sm w-full text-body-sm">
                  <caption className="sr-only">{t('entries')}</caption>
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">{t('account')}</th>
                      <th scope="col">{t('debit')}</th>
                      <th scope="col">{t('credit')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {j.entries.map((e, index) => (
                      <tr key={`${e.account}-${index}`} className="border-t border-rule">
                        <th
                          scope="row"
                          className={
                            e.amountMinor < 0
                              ? 'py-1.5 ps-lg text-start font-normal text-ink-2'
                              : 'py-1.5 text-start font-normal text-ink-1'
                          }
                        >
                          {tAccount(e.account)}
                        </th>
                        <td className="w-36 py-1.5 text-end">
                          {e.amountMinor > 0 && (
                            <Money minor={e.amountMinor} currency={e.currency} />
                          )}
                        </td>
                        <td className="w-36 py-1.5 text-end text-ink-2">
                          {e.amountMinor < 0 && (
                            <Money minor={-e.amountMinor} currency={e.currency} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </li>
            ))}
          </ol>
        )}
        <Pager
          pathname="/admin/payments/ledger"
          query={{ kind, referenceId }}
          cursor={cursor}
          nextCursor={journals.nextCursor}
        />
      </section>
    </>
  );
}

export default function LedgerPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Ledger searchParams={searchParams} />
    </Suspense>
  );
}
