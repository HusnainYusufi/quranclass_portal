import type { Metadata } from 'next';
import { SearchBox } from '@/components/admin/search-box';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { FilterBanner, Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, statusParam, uuidParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { BookingStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { BOOKING_STATUSES, listAdminBookings } from '@/lib/api/admin-bookings';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('bookings') };
}

/** All bookings, by status; filter to one Ustad or learner from links elsewhere. */
async function Bookings({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('bookings.manage')) {
    return <Forbidden title={(await getTranslations('admin'))('bookings')} />;
  }
  const t = await getTranslations('adminOps.bookings');
  const tStatus = await getTranslations('adminOps.status.booking');
  const tType = await getTranslations('adminOps.bookingType');
  const tSpec = await getTranslations('enums.specialization');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, BOOKING_STATUSES, 'all');
  const teacherId = uuidParam(params.teacherId);
  const studentId = uuidParam(params.studentId);
  const cursor = one(params.cursor);
  const { raw, q } = searchTerm(params.q);
  const tSearch = await getTranslations('adminPlatform.search');
  const page = await listAdminBookings({
    status: status === 'all' ? undefined : status,
    teacherId,
    studentId,
    q,
    cursor,
    limit: 25,
  });
  const date = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const filters = { teacherId, studentId, q };

  return (
    <>
      <ModuleHeader module="bookings" current="bookings" viewer={viewer} />
      {(teacherId || studentId) && (
        <FilterBanner
          text={teacherId ? t('filteredTeacher') : t('filteredStudent')}
          clearHref="/admin/bookings"
        />
      )}
      <SearchBox
        id="bookings-q"
        value={raw}
        placeholder={tSearch('bookings')}
        keep={{ status, teacherId, studentId }}
        pathname="/admin/bookings"
      />
      <StatusTabs
        pathname="/admin/bookings"
        statuses={BOOKING_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
        query={filters}
      />
      {page.items.length === 0 ? (
        <Notice title={status === 'all' ? t('emptyTitle') : t('emptyOther')}>
          {status === 'all' && <p>{t('emptyBody')}</p>}
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          openLabel={tCommon('open')}
          rows={page.items}
          rowKey={(b) => b.id}
          rowHref={(b) => `/admin/bookings/${b.id}`}
          columns={[
            {
              key: 'learner',
              header: t('learner'),
              cell: (b) => (
                <span className="block">
                  <span dir="auto">{b.student.name}</span>
                  <span className="block text-body-sm font-normal text-ink-3">
                    {tSpec(b.specialization)}
                  </span>
                </span>
              ),
            },
            {
              key: 'ustad',
              header: t('ustad'),
              hideBelow: 'sm',
              cell: (b) => <span dir="auto">{b.teacher.displayName}</span>,
            },
            {
              key: 'package',
              header: t('package'),
              hideBelow: 'md',
              cell: (b) => (
                <span className="block">
                  {tType(b.type)}
                  <span className="block text-body-sm text-ink-3">
                    {tCommon('minutes', { count: b.durationMinutes })}
                  </span>
                </span>
              ),
            },
            {
              key: 'starts',
              header: t('starts'),
              hideBelow: 'lg',
              cell: (b) => <span className="tabular">{date(b.startDate)}</span>,
            },
            {
              key: 'status',
              header: tCommon('status'),
              cell: (b) => <BookingStatusPill status={b.status} />,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/bookings"
        query={{ status, ...filters }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function BookingsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Bookings searchParams={searchParams} />
    </Suspense>
  );
}
