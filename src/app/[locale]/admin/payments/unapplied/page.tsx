import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { SettleUnappliedDialog } from '@/components/admin-ops/dispute-actions';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Notice } from '@/components/ui/notice';
import { listUnapplied } from '@/lib/api/admin-finance';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.unapplied');
  return { title: t('title') };
}

/**
 * Money verified for a booking period that was already released or
 * cancelled (PRD §9 "late payment"). It bought no classes, so finance refunds
 * it or returns it as class credit.
 */
async function Unapplied({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('finance.unapplied');
  if (!viewer.can('refunds.manage')) return <Forbidden title={t('title')} />;
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const cursor = one(params.cursor);
  const page = await listUnapplied({ cursor, limit: 25 });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  return (
    <>
      <ModuleHeader module="payments" current="unapplied" viewer={viewer} />
      <Hint>{t('hint')}</Hint>
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          openLabel={tCommon('open')}
          rows={page.items}
          rowKey={(row) => row.invoiceId}
          rowHref={(row) => `/admin/payments/invoices/${row.invoiceId}`}
          columns={[
            {
              key: 'invoice',
              header: t('invoice'),
              cell: (row) => <span dir="ltr">{row.invoiceNumber}</span>,
            },
            {
              key: 'payer',
              header: t('payer'),
              cell: (row) => <span dir="auto">{row.payerName ?? '—'}</span>,
            },
            {
              key: 'paid',
              header: t('paidAt'),
              hideBelow: 'md',
              cell: (row) => <span className="tabular">{row.paidAt ? when(row.paidAt) : '—'}</span>,
            },
            {
              key: 'unapplied',
              header: t('unapplied'),
              numeric: true,
              cell: (row) => (
                <span>
                  <Money
                    minor={row.unappliedMinor}
                    currency={row.currency}
                    className="text-ink-1"
                  />
                  {row.pendingRefundMinor > 0 && (
                    <span className="block text-label text-ink-3">
                      {t('pendingRefund', {
                        amount: format.number(row.pendingRefundMinor / 100, {
                          style: 'currency',
                          currency: row.currency,
                        }),
                      })}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'act',
              header: tCommon('actions'),
              interactive: true,
              cell: (row) => (
                <SettleUnappliedDialog
                  invoiceId={row.invoiceId}
                  amountMinor={row.unappliedMinor}
                  currency={row.currency}
                />
              ),
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/payments/unapplied"
        query={{}}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function UnappliedPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Unapplied searchParams={searchParams} />
    </Suspense>
  );
}
