import type { Metadata } from 'next';
import { DownloadIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { dateParam, uuidParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { RangeForm } from '@/components/admin-ops/range-form';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import { listAdminPaymentAccounts } from '@/lib/api/admin-catalog';
import { getReconciliation } from '@/lib/api/admin-finance';
import { ApiProblemError } from '@/lib/api/errors';
import { csvHref } from '@/lib/api/finance-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.reconciliation');
  return { title: t('title') };
}

/**
 * Money in and out per platform payment account (PRD §9), to match against
 * each bank or wallet statement. Lines recorded without an account are
 * unmatched: open them and record where the money went.
 */
async function Reconciliation({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('finance.reconciliation');
  if (!viewer.can('ledger.read')) return <Forbidden title={t('title')} />;
  const tType = await getTranslations('finance.reconciliation.type');
  const format = await getFormatter();
  const params = await searchParams;
  const query = {
    from: dateParam(params.from),
    to: dateParam(params.to),
    paymentAccountId: uuidParam(params.account),
  };
  const [view, accounts] = await Promise.all([
    getReconciliation(query).catch((error: unknown) => {
      if (error instanceof ApiProblemError && error.problem.code === 'statement-range-invalid') {
        return null;
      }
      throw error;
    }),
    listAdminPaymentAccounts().catch(() => []),
  ]);
  if (!view) {
    return (
      <>
        <ModuleHeader module="payments" current="reconciliation" viewer={viewer} />
        <Notice title={t('rangeInvalid')}>
          <p>{t('rangeInvalidBody')}</p>
        </Notice>
      </>
    );
  }
  const titles = new Map(accounts.map((a) => [a.id, a.title]));
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: view.timeZone,
    });
  const shown = t('shown', {
    from: format.dateTime(new Date(`${view.from}T00:00:00`), { dateStyle: 'medium' }),
    to: format.dateTime(new Date(`${view.to}T00:00:00`), { dateStyle: 'medium' }),
    zone: view.timeZone,
  });
  const download = csvHref('reconciliation', {
    from: view.from,
    to: view.to,
    paymentAccountId: query.paymentAccountId,
  });

  return (
    <>
      <ModuleHeader
        module="payments"
        current="reconciliation"
        viewer={viewer}
        actions={
          <a
            href={download}
            className="inline-flex min-h-11 items-center gap-xs rounded-full border border-rule-strong px-md text-body-sm font-medium text-ink-1 hover:bg-paper-sunken"
          >
            <DownloadIcon aria-hidden="true" className="size-4" />
            {t('csv')}
          </a>
        }
      />
      <Hint>{t('hint')}</Hint>
      <RangeForm from={view.from} to={view.to} shown={shown}>
        <div className="space-y-1.5">
          <Label htmlFor="recon-account" className="text-body-sm text-ink-2">
            {t('account')}
          </Label>
          <NativeSelect
            id="recon-account"
            name="account"
            defaultValue={query.paymentAccountId ?? ''}
            className="w-56"
          >
            <option value="">{t('allAccounts')}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.title}
              </option>
            ))}
          </NativeSelect>
        </div>
      </RangeForm>

      {view.accounts.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <>
          <ul className="mb-lg grid gap-md sm:grid-cols-2 xl:grid-cols-3">
            {view.accounts.map((account) => {
              const unmatched = account.paymentAccountId === null;
              return (
                <li
                  key={account.paymentAccountId ?? 'unmatched'}
                  className={cn(
                    'rounded-2xl border p-md',
                    unmatched ? 'border-warn/50 bg-gold-tint' : 'border-rule bg-paper-raised',
                  )}
                >
                  <p className="text-body font-medium text-ink-1" dir="auto">
                    {unmatched ? t('unmatched') : (account.title ?? t('unknownAccount'))}
                  </p>
                  {unmatched && <p className="text-body-sm text-ink-2">{t('unmatchedHint')}</p>}
                  <dl className="mt-sm grid grid-cols-3 gap-sm text-body-sm">
                    <div>
                      <dt className="text-ink-3">{t('in')}</dt>
                      <dd>
                        <Money minor={account.inMinor} className="text-ink-1" />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">{t('out')}</dt>
                      <dd>
                        <Money minor={account.outMinor} className="text-ink-1" />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">{t('net')}</dt>
                      <dd>
                        <Money minor={account.netMinor} className="font-medium text-ink-1" />
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-xs text-label text-ink-3">
                    {t('lines', { count: account.lineCount })}
                  </p>
                </li>
              );
            })}
          </ul>

          {view.truncated && (
            <p role="status" className="mb-sm text-body-sm text-ink-2">
              {t('truncated')}
            </p>
          )}
          <div className="overflow-x-auto rounded-2xl border border-rule bg-paper-raised">
            <table className="w-full min-w-[48rem] text-body-sm">
              <caption className="sr-only">{t('caption')}</caption>
              <thead className="border-b border-rule text-ink-3">
                <tr>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.date')}
                  </th>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.type')}
                  </th>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.counterparty')}
                  </th>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.reference')}
                  </th>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('cols.account')}
                  </th>
                  <th scope="col" className="px-md py-sm text-end font-medium">
                    {t('cols.amount')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {view.lines.map((line) => (
                  <tr key={`${line.type}-${line.id}`}>
                    <td className="px-md py-sm tabular">{when(line.at)}</td>
                    <td className="px-md py-sm">
                      {tType(line.type)}
                      {line.documentNumber && (
                        <span className="block text-label text-ink-3" dir="ltr">
                          {line.documentNumber}
                        </span>
                      )}
                    </td>
                    <td className="px-md py-sm" dir="auto">
                      {line.counterparty ?? '—'}
                    </td>
                    <td className="font-mono px-md py-sm" dir="ltr">
                      {line.reference ?? '—'}
                    </td>
                    <td className="px-md py-sm">
                      {line.paymentAccountId ? (
                        (titles.get(line.paymentAccountId) ?? t('unknownAccount'))
                      ) : (
                        <span className="text-warn">{t('unmatched')}</span>
                      )}
                    </td>
                    <td
                      className={cn(
                        'px-md py-sm text-end',
                        line.amountMinor < 0 ? 'text-danger' : 'text-ink-1',
                      )}
                    >
                      <Money minor={line.amountMinor} currency={line.currency} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

export default function ReconciliationPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Reconciliation searchParams={searchParams} />
    </Suspense>
  );
}
