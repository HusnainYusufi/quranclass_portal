import type { Metadata } from 'next';
import { SearchBox } from '@/components/admin/search-box';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { FilterBanner, Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, statusParam, uuidParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { InvoiceStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { INVOICE_STATUSES, listAdminInvoices } from '@/lib/api/admin-finance';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('invoices') };
}

/** Every invoice, filterable by status, payer or booking (PRD §9). */
async function Invoices({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('payments.verify')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('invoices')} />;
  }
  const t = await getTranslations('adminOps.invoices');
  const tStatus = await getTranslations('adminOps.status.invoice');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, INVOICE_STATUSES, 'all');
  const payerId = uuidParam(params.payerId);
  const bookingId = uuidParam(params.bookingId);
  const cursor = one(params.cursor);
  const { raw, q } = searchTerm(params.q);
  const tSearch = await getTranslations('adminPlatform.search');
  const page = await listAdminInvoices({
    status: status === 'all' ? undefined : status,
    payerId,
    bookingId,
    q,
    cursor,
    limit: 25,
  });
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });
  const filters = { payerId, bookingId, q };

  return (
    <>
      <ModuleHeader module="payments" current="invoices" viewer={viewer} />
      {(payerId || bookingId) && (
        <FilterBanner
          text={payerId ? t('filteredPayer') : t('filteredBooking')}
          clearHref="/admin/payments/invoices"
        />
      )}
      <SearchBox
        id="invoices-q"
        value={raw}
        placeholder={tSearch('invoices')}
        keep={{ status, payerId, bookingId }}
        pathname="/admin/payments/invoices"
      />
      <StatusTabs
        pathname="/admin/payments/invoices"
        statuses={INVOICE_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
        query={filters}
      />
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          openLabel={tCommon('open')}
          rows={page.items}
          rowKey={(i) => i.id}
          rowHref={(i) => `/admin/payments/invoices/${i.id}`}
          columns={[
            {
              key: 'number',
              header: t('number'),
              cell: (i) => (
                <span className="block">
                  <span dir="ltr">{i.number}</span>
                  <span className="block text-body-sm font-normal text-ink-3" dir="auto">
                    {i.description}
                  </span>
                </span>
              ),
            },
            {
              key: 'total',
              header: t('total'),
              numeric: true,
              cell: (i) => (
                <Money minor={i.totalMinor} currency={i.currency} className="text-ink-1" />
              ),
            },
            {
              key: 'due',
              header: t('due'),
              hideBelow: 'sm',
              cell: (i) => <span className="tabular">{date(i.dueAt)}</span>,
            },
            {
              key: 'created',
              header: tCommon('created'),
              hideBelow: 'md',
              cell: (i) => <span className="tabular">{date(i.createdAt)}</span>,
            },
            {
              key: 'status',
              header: tCommon('status'),
              cell: (i) => <InvoiceStatusPill status={i.status} />,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/payments/invoices"
        query={{ status, ...filters }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function InvoicesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Invoices searchParams={searchParams} />
    </Suspense>
  );
}
