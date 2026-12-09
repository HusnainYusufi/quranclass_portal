import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { OpenFileButton } from '@/components/finance/open-file-button';
import { ButtonLink } from '@/components/ui/button-link';
import { CancelPayout } from '@/components/teaching/cancel-payout';
import {
  EmptyNote,
  FilterTabs,
  NextPage,
  one,
  type SearchParams,
} from '@/components/teaching/filters';
import { optional } from '@/components/teaching/load';
import { PayoutAccounts } from '@/components/teaching/payout-accounts';
import { WithdrawPanel } from '@/components/teaching/withdraw-panel';
import { Link } from '@/i18n/navigation';
import {
  EARNING_STATUSES,
  getEarningsSummary,
  listEarnings,
  listPayoutAccounts,
  listPayouts,
  type EarningStatus,
  type PayoutAccount,
} from '@/lib/api/earnings';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';
import { AreaSkeleton } from '../../area-skeleton';
import { ownPayoutProofUrlAction } from './finance-actions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.earnings');
  return { title: t('title') };
}

/** Earnings and payouts (PRD §17): balances, withdrawal, payout history and the ledger. */
async function Earnings({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.earnings');
  const tFinance = await getTranslations('finance.earnings');
  const tEarning = await getTranslations('teaching.earningStatus');
  const tPayout = await getTranslations('teaching.payoutStatus');
  const tMethod = await getTranslations('enums.payoutMethod');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  const params = await searchParams;
  const status = EARNING_STATUSES.find((s) => s === one(params.status));
  const cursor = one(params.cursor);

  const [summary, payouts, ledger, accounts] = await Promise.all([
    getEarningsSummary(),
    optional(() => listPayouts({ limit: 10 })),
    optional(() => listEarnings({ status, cursor, limit: 25 })),
    optional(() => listPayoutAccounts()),
  ]);
  const currency = summary.currency;
  const money = (minor: number) =>
    format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone });
  const methodLabel = (method: string) =>
    method === 'BANK_TRANSFER' || method === 'JAZZCASH' || method === 'EASYPAISA'
      ? tMethod(method)
      : method;
  const accountLabel = (a: PayoutAccount) =>
    `${a.bankName ?? methodLabel(a.method)} ·••• ${a.accountLast4} (${a.accountTitle})`;

  const tiles = [
    { key: 'available', value: summary.availableMinor, accent: true },
    { key: 'pending', value: summary.pendingMinor },
    { key: 'inPayout', value: summary.inPayoutMinor },
    { key: 'paid', value: summary.paidMinor },
  ] as const;
  const filterHref = (s?: EarningStatus) =>
    s ? `/app/ustad/earnings?status=${s}` : '/app/ustad/earnings';

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <ButtonLink href="/app/ustad/earnings/statement" variant="outline" size="sm">
            {tFinance('statementLink')}
          </ButtonLink>
        }
      />
      <div className="mb-lg grid gap-lg xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="balances-title">
          <h2 id="balances-title" className="sr-only">
            {t('balances')}
          </h2>
          <dl className="grid grid-cols-2 gap-md">
            {tiles.map((tile) => (
              <div
                key={tile.key}
                className={cn(
                  'rounded-2xl border p-md',
                  'accent' in tile ? 'border-green bg-green-tint' : 'border-rule bg-paper-raised',
                )}
              >
                <dt className="text-label text-ink-3">{t(`tiles.${tile.key}`)}</dt>
                <dd
                  className={cn(
                    'mt-1 tabular text-h2 font-semibold',
                    'accent' in tile ? 'text-green' : 'text-ink-1',
                  )}
                >
                  {money(tile.value)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-sm text-body-sm text-ink-3">
            {summary.nextAvailableAt
              ? t('nextAvailable', { date: date(summary.nextAvailableAt) })
              : t('holdNote')}
          </p>
          <p className="mt-xs text-body-sm text-ink-3">
            {summary.withdrawalThisCycle
              ? tFinance('cycleUsed', { date: date(summary.nextCycleStartsAt) })
              : tFinance(summary.settlementCycle === 'MONTHLY' ? 'cycleMonthly' : 'cycleWeekly')}
          </p>
        </section>
        <WithdrawPanel
          availableMinor={summary.availableMinor}
          minPayoutMinor={summary.minPayoutMinor}
          currency={currency}
          accounts={(accounts ?? []).map((a) => ({
            id: a.id,
            label: accountLabel(a),
            isDefault: a.isDefault,
          }))}
          hasOpenPayout={
            summary.withdrawalThisCycle ||
            (payouts?.items ?? []).some((p) => p.status === 'REQUESTED' || p.status === 'APPROVED')
          }
        />
      </div>

      <div className="mb-lg">
        {accounts ? (
          <PayoutAccounts accounts={accounts} />
        ) : (
          <p className="rounded-2xl border border-rule bg-paper-raised p-md text-body-sm text-ink-3">
            {t('accountsUnavailable')}
          </p>
        )}
      </div>

      <section aria-labelledby="payouts-title" className="mb-lg">
        <h2 id="payouts-title" className="mb-sm headline text-h3">
          {t('payouts')}
        </h2>
        {!payouts || payouts.items.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noPayouts')}</p>
        ) : (
          <ul className="divide-y divide-rule rounded-2xl border border-rule bg-paper-raised px-md">
            {payouts.items.map((payout) => (
              <li
                key={payout.id}
                className="flex flex-wrap items-center justify-between gap-sm py-sm"
              >
                <div className="min-w-0">
                  <p className="tabular text-body font-medium text-ink-1">
                    {money(payout.amountMinor)}
                  </p>
                  <p className="text-body-sm text-ink-3">
                    {date(payout.createdAt)}
                    {payout.payoutAccount && <> · {accountLabel(payout.payoutAccount)}</>}
                    {payout.reference && <> · {t('reference', { reference: payout.reference })}</>}
                  </p>
                  {payout.rejectionReason && (
                    <p className="text-body-sm text-danger" dir="auto">
                      {payout.rejectionReason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-sm">
                  <span className="rounded-full bg-paper-sunken px-2 py-0.5 text-label text-ink-2">
                    {tPayout(payout.status)}
                  </span>
                  {payout.status === 'REQUESTED' && <CancelPayout payoutId={payout.id} />}
                  {payout.hasProof && (
                    <OpenFileButton
                      id={payout.id}
                      action={ownPayoutProofUrlAction}
                      label={tFinance('proof')}
                      variant="ghost"
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ledger-title">
        <h2 id="ledger-title" className="mb-sm headline text-h3">
          {t('ledger')}
        </h2>
        <FilterTabs
          label={t('filterLabel')}
          items={[
            { key: 'all', label: t('all'), href: filterHref(), active: !status },
            ...EARNING_STATUSES.map((s) => ({
              key: s,
              label: tEarning(s),
              href: filterHref(s),
              active: s === status,
            })),
          ]}
        />
        {!ledger || ledger.items.length === 0 ? (
          <EmptyNote title={t('noEarnings')}>{t('noEarningsBody')}</EmptyNote>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-rule bg-paper-raised">
            <table className="w-full min-w-[40rem] text-body-sm">
              <thead className="text-start text-label text-ink-3">
                <tr className="border-b border-rule">
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.date')}
                  </th>
                  <th scope="col" className="px-md py-sm text-end font-medium">
                    {t('cols.gross')}
                  </th>
                  <th scope="col" className="px-md py-sm text-end font-medium">
                    {t('cols.commission')}
                  </th>
                  <th scope="col" className="px-md py-sm text-end font-medium">
                    {t('cols.net')}
                  </th>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.status')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {ledger.items.map((earning) => (
                  <tr key={earning.id}>
                    <td className="px-md py-sm">
                      {earning.sessionId ? (
                        <Link
                          href={`/app/ustad/classes/${earning.sessionId}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {date(earning.createdAt)}
                        </Link>
                      ) : (
                        <>
                          {date(earning.createdAt)}
                          <span className="block text-label text-ink-3">
                            {tFinance(earning.netMinor < 0 ? 'deduction' : 'credit')}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-md py-sm text-end tabular">{money(earning.grossMinor)}</td>
                    <td className="px-md py-sm text-end tabular text-ink-3">
                      −{money(earning.commissionMinor)}
                      <span className="block text-label">
                        {format.number(earning.commissionBasisPoints / 10_000, {
                          style: 'percent',
                          maximumFractionDigits: 1,
                        })}
                      </span>
                    </td>
                    <td className="px-md py-sm text-end tabular font-medium text-ink-1">
                      {money(earning.netMinor)}
                    </td>
                    <td className="px-md py-sm">
                      {tEarning(earning.status)}
                      {earning.status === 'PENDING' && (
                        <span className="block text-label text-ink-3">
                          {t('availableOn', { date: date(earning.availableAt) })}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <NextPage
          href={
            ledger?.nextCursor
              ? `/app/ustad/earnings?${new URLSearchParams({ ...(status ? { status } : {}), cursor: ledger.nextCursor })}`
              : null
          }
        >
          {t('more')}
        </NextPage>
      </section>
    </>
  );
}

export default function EarningsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <Earnings searchParams={searchParams} />
    </Suspense>
  );
}
