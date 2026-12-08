import type { Metadata } from 'next';
import { SearchBox } from '@/components/admin/search-box';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { CopyIcon, TriangleAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Hint, ModuleHeader, firstOpenPage } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { goTo, one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { PaymentStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { listAdminPayments, PAYMENT_STATUSES } from '@/lib/api/admin-finance';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('payments') };
}

/** Payment verification queue (PRD §9): proofs waiting for finance, oldest first. */
async function Queue({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('payments.verify')) {
    const first = firstOpenPage(viewer, 'payments');
    if (first) return goTo(first);
    return <Forbidden title={(await getTranslations('admin'))('payments')} />;
  }
  const t = await getTranslations('adminOps.payments');
  const tStatus = await getTranslations('adminOps.status.payment');
  const tMethod = await getTranslations('adminOps.method');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, PAYMENT_STATUSES, 'PENDING_VERIFICATION');
  const cursor = one(params.cursor);
  const { raw, q } = searchTerm(params.q);
  const tSearch = await getTranslations('adminPlatform.search');
  const page = await listAdminPayments({
    status: status === 'all' ? undefined : status,
    q,
    cursor,
    limit: 25,
  });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });

  return (
    <>
      <ModuleHeader module="payments" current="queue" viewer={viewer} />
      <Hint>{t('hint')}</Hint>
      <SearchBox
        id="payments-q"
        value={raw}
        placeholder={tSearch('payments')}
        keep={{ status }}
        pathname="/admin/payments"
      />
      <StatusTabs
        pathname="/admin/payments"
        statuses={PAYMENT_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
        query={{ q }}
      />
      {page.items.length === 0 ? (
        <Notice title={status === 'PENDING_VERIFICATION' ? t('emptyTitle') : t('emptyOther')}>
          {status === 'PENDING_VERIFICATION' && <p>{t('emptyBody')}</p>}
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          openLabel={tCommon('open')}
          rows={page.items}
          rowKey={(p) => p.id}
          rowHref={(p) => `/admin/payments/${p.id}`}
          columns={[
            {
              key: 'payer',
              header: t('payer'),
              cell: (p) => (
                <span className="block">
                  <span dir="auto">{p.payer.fullName}</span>
                  <span className="block text-body-sm font-normal text-ink-3" dir="ltr">
                    {p.invoice.number}
                  </span>
                </span>
              ),
            },
            {
              key: 'amount',
              header: tCommon('amount'),
              numeric: true,
              cell: (p) => (
                <span className="inline-flex flex-col items-end gap-1">
                  <Money minor={p.amountMinor} currency={p.currency} className="text-ink-1" />
                  {p.amountMinor !== p.invoice.totalMinor && (
                    <span className="inline-flex items-center gap-1 text-body-sm text-warn">
                      <TriangleAlertIcon aria-hidden="true" className="size-3.5" />
                      {t('mismatch')}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'method',
              header: t('method'),
              hideBelow: 'sm',
              cell: (p) => (
                <span className="block">
                  {tMethod(p.method)}
                  <span className="font-mono block text-body-sm text-ink-3" dir="ltr">
                    {p.transactionRef}
                  </span>
                </span>
              ),
            },
            {
              key: 'submitted',
              header: t('submitted'),
              hideBelow: 'md',
              cell: (p) => <span className="tabular">{when(p.createdAt)}</span>,
            },
            {
              key: 'status',
              header: tCommon('status'),
              cell: (p) => (
                <span className="inline-flex flex-wrap items-center gap-xs">
                  <PaymentStatusPill status={p.status} />
                  {p.duplicateProofOf.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 text-body-sm font-medium text-danger">
                      <CopyIcon aria-hidden="true" className="size-3.5" />
                      {t('duplicate')}
                    </span>
                  )}
                </span>
              ),
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/payments"
        query={{ status, q }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function PaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}
