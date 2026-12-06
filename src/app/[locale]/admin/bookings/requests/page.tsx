import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { formatWeeklySlots } from '@/components/admin-ops/schedule';
import { ListSkeleton } from '@/components/admin-ops/states';
import { RequestStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listAdminRequests, REQUEST_STATUSES } from '@/lib/api/admin-bookings';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('requests') };
}

/** Booking requests waiting for (or answered by) Ustads (PRD §8). Read-only for staff. */
async function Requests({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('bookings.manage')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('requests')} />;
  }
  const t = await getTranslations('adminOps.requests');
  const tBookings = await getTranslations('adminOps.bookings');
  const tStatus = await getTranslations('adminOps.status.request');
  const tType = await getTranslations('adminOps.bookingType');
  const tSpec = await getTranslations('enums.specialization');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, REQUEST_STATUSES, 'PENDING');
  const cursor = one(params.cursor);
  const page = await listAdminRequests({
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
      <ModuleHeader module="bookings" current="requests" viewer={viewer} />
      <Hint>{t('hint')}</Hint>
      <StatusTabs
        pathname="/admin/bookings/requests"
        statuses={REQUEST_STATUSES}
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
              key: 'learner',
              header: tBookings('learner'),
              cell: (r) => (
                <span className="block">
                  <span dir="auto">{r.student.name}</span>
                  <span className="block text-body-sm font-normal text-ink-3">
                    {tSpec(r.specialization)} · {tType(r.type)}
                  </span>
                </span>
              ),
            },
            {
              key: 'ustad',
              header: tBookings('ustad'),
              hideBelow: 'sm',
              cell: (r) => <span dir="auto">{r.teacher.displayName}</span>,
            },
            {
              key: 'times',
              header: t('times'),
              hideBelow: 'lg',
              className: 'max-w-[30ch]',
              cell: (r) =>
                r.weeklySlots.length > 0 ? (
                  <span title={formatWeeklySlots(format, r.weeklySlots)}>
                    {formatWeeklySlots(format, r.weeklySlots)}
                  </span>
                ) : (
                  <span className="block">
                    {r.sessionStarts[0] ? (
                      <span className="tabular">{when(r.sessionStarts[0])}</span>
                    ) : (
                      '—'
                    )}
                    {r.sessionStarts.length > 1 && (
                      <span className="block text-body-sm text-ink-3">
                        {t('single', { count: r.sessionStarts.length })}
                      </span>
                    )}
                  </span>
                ),
            },
            {
              key: 'price',
              header: t('price'),
              numeric: true,
              hideBelow: 'md',
              cell: (r) => <Money minor={r.price.totalMinor} currency={r.price.currency} />,
            },
            {
              key: 'expires',
              header: t('expires'),
              hideBelow: 'md',
              cell: (r) =>
                r.status === 'PENDING' ? <span className="tabular">{when(r.expiresAt)}</span> : '—',
            },
            {
              key: 'status',
              header: tCommon('status'),
              interactive: true,
              cell: (r) => (
                <span className="inline-flex flex-wrap items-center gap-sm">
                  <RequestStatusPill status={r.status} />
                  {r.bookingId && (
                    <Link
                      href={`/admin/bookings/${r.bookingId}`}
                      className="inline-flex min-h-11 items-center text-body-sm font-medium text-green underline-offset-4 hover:underline"
                    >
                      {t('openBooking')}
                    </Link>
                  )}
                </span>
              ),
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/bookings/requests"
        query={{ status }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function RequestsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Requests searchParams={searchParams} />
    </Suspense>
  );
}
