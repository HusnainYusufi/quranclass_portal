import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { CancellationStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { CANCELLATION_STATUSES, listCancellations } from '@/lib/api/admin-bookings';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('cancellations') };
}

/** Cancellation requests from payers (PRD §20), oldest first. */
async function Cancellations({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('bookings.manage')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('cancellations')} />;
  }
  const t = await getTranslations('adminOps.cancellations');
  const tStatus = await getTranslations('adminOps.status.cancellation');
  const tReason = await getTranslations('adminOps.cancellationReason');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, CANCELLATION_STATUSES, 'PENDING');
  const cursor = one(params.cursor);
  const page = await listCancellations({
    status: status === 'all' ? undefined : status,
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
      <ModuleHeader module="bookings" current="cancellations" viewer={viewer} />
      <StatusTabs
        pathname="/admin/bookings/cancellations"
        statuses={CANCELLATION_STATUSES}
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
          openLabel={tCommon('open')}
          rows={page.items}
          rowKey={(c) => c.id}
          rowHref={(c) => `/admin/bookings/cancellations/${c.id}`}
          columns={[
            {
              key: 'reason',
              header: t('reason'),
              cell: (c) => (
                <span className="block">
                  {tReason(c.reasonCategory)}
                  <span
                    className="line-clamp-1 block max-w-[48ch] text-body-sm font-normal text-ink-3"
                    dir="auto"
                  >
                    {c.details}
                  </span>
                </span>
              ),
            },
            {
              key: 'requested',
              header: t('requested'),
              hideBelow: 'sm',
              cell: (c) => <span className="tabular">{when(c.createdAt)}</span>,
            },
            {
              key: 'refund',
              header: t('refund'),
              numeric: true,
              hideBelow: 'md',
              cell: (c) => (c.refundMinor === null ? '—' : <Money minor={c.refundMinor} />),
            },
            {
              key: 'status',
              header: tCommon('status'),
              cell: (c) => <CancellationStatusPill status={c.status} />,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/bookings/cancellations"
        query={{ status }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function CancellationsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Cancellations searchParams={searchParams} />
    </Suspense>
  );
}
