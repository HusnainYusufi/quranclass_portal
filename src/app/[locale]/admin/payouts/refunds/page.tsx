import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { CancelRefundDialog, MarkRefundPaidDialog } from '@/components/admin-ops/payout-actions';
import { ListSkeleton } from '@/components/admin-ops/states';
import { RefundStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listAdminRefunds, REFUND_STATUSES } from '@/lib/api/admin-finance';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('refunds') };
}

/** Refunds owed to payers (PRD §20): pay each one, then record how. */
async function Refunds({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('refunds.manage')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('refunds')} />;
  }
  const t = await getTranslations('adminOps.refunds');
  const tStatus = await getTranslations('adminOps.status.refund');
  const tMethod = await getTranslations('adminOps.method');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, REFUND_STATUSES, 'PENDING');
  const cursor = one(params.cursor);
  const page = await listAdminRefunds({
    status: status === 'all' ? undefined : status,
    cursor,
    limit: 25,
  });
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });
  const canOpenInvoice = viewer.can('payments.verify');

  return (
    <>
      <ModuleHeader module="payouts" current="refunds" viewer={viewer} />
      <Hint>{t('hint')}</Hint>
      <StatusTabs
        pathname="/admin/payouts/refunds"
        statuses={REFUND_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
      />
      {page.items.length === 0 ? (
        <Notice title={status === 'PENDING' ? t('emptyTitle') : t('emptyOther')}>
          {status === 'PENDING' && <p>{t('emptyBody')}</p>}
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={page.items}
          rowKey={(r) => r.id}
          columns={[
            {
              key: 'invoice',
              header: t('invoice'),
              cell: (r) => (
                <span className="block">
                  {canOpenInvoice ? (
                    <Link
                      href={`/admin/payments/invoices/${r.invoiceId}`}
                      className="text-green underline-offset-4 hover:underline"
                      dir="ltr"
                    >
                      {r.invoiceNumber}
                    </Link>
                  ) : (
                    <span dir="ltr">{r.invoiceNumber}</span>
                  )}
                  <span className="block tabular text-body-sm font-normal text-ink-3">
                    {date(r.createdAt)}
                  </span>
                </span>
              ),
            },
            {
              key: 'amount',
              header: tCommon('amount'),
              numeric: true,
              cell: (r) => (
                <Money minor={r.amountMinor} currency={r.currency} className="text-ink-1" />
              ),
            },
            {
              key: 'reason',
              header: t('reason'),
              hideBelow: 'md',
              className: 'max-w-[28ch]',
              cell: (r) => (
                <span className="line-clamp-2" dir="auto" title={r.reason}>
                  {r.cancellationRequestId ? `${t('fromCancellation')} · ` : ''}
                  {r.reason}
                </span>
              ),
            },
            {
              key: 'paid',
              header: t('paidVia'),
              hideBelow: 'lg',
              cell: (r) =>
                r.method ? (
                  <span>
                    {tMethod(r.method)}{' '}
                    <span className="font-mono text-ink-3" dir="ltr">
                      {r.reference}
                    </span>
                  </span>
                ) : (
                  '—'
                ),
            },
            {
              key: 'status',
              header: tCommon('status'),
              cell: (r) => <RefundStatusPill status={r.status} />,
            },
            {
              key: 'actions',
              header: tCommon('actions'),
              interactive: true,
              cell: (r) =>
                r.status === 'PENDING' ? (
                  <span className="flex flex-wrap justify-end gap-xs">
                    <CancelRefundDialog refundId={r.id} />
                    <MarkRefundPaidDialog
                      refundId={r.id}
                      amountMinor={r.amountMinor}
                      currency={r.currency}
                    />
                  </span>
                ) : null,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/payouts/refunds"
        query={{ status }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function RefundsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Refunds searchParams={searchParams} />
    </Suspense>
  );
}
