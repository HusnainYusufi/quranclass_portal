import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Meter } from '@/components/admin-ops/charts';
import { Block, Stat } from '@/components/admin-ops/facts';
import { OpsTable } from '@/components/admin-ops/ops-table';
import type { SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { readFilters } from '@/components/reports/filters';
import { reportFormat } from '@/components/reports/format';
import { ReportShell } from '@/components/reports/report-shell';
import { type FunnelBreakdownRow, getBookingsReport } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('funnel') };
}

/** Booking requests to accepted to paid, with cancellations, by course and package (PRD §31). */
async function Funnel({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('funnel')} />;
  }
  const t = await getTranslations('reports.funnel');
  const tCourse = await getTranslations('enums.specialization');
  const filters = await readFilters(searchParams);
  const report = await getBookingsReport(filters);
  const { percent } = await reportFormat();
  const r = report.requests;
  const b = report.bookings;
  const table = (caption: string, rows: FunnelBreakdownRow[], course: boolean) =>
    rows.length === 0 ? null : (
      <OpsTable
        caption={caption}
        rows={rows}
        rowKey={(row) => row.key}
        columns={[
          {
            key: 'label',
            header: caption,
            cell: (row) =>
              course && tCourse.has(row.key as 'NAZRA') ? (
                tCourse(row.key as 'NAZRA')
              ) : (
                <span dir="auto">{row.label ?? '—'}</span>
              ),
          },
          { key: 'requests', header: t('requests'), numeric: true, cell: (row) => row.requests },
          { key: 'accepted', header: t('accepted'), numeric: true, cell: (row) => row.accepted },
          {
            key: 'confirmed',
            header: t('confirmed'),
            numeric: true,
            cell: (row) => (
              <span className="block">
                {row.confirmed}
                <span className="block text-body-sm text-ink-3">
                  {percent(
                    row.requests > 0 ? Math.round((row.confirmed * 10_000) / row.requests) : null,
                  )}
                </span>
              </span>
            ),
          },
        ]}
      />
    );
  return (
    <ReportShell
      current="funnel"
      viewer={viewer}
      csv="bookings"
      filters={filters}
      fields={['teacher', 'course', 'package', 'country']}
      range={report.range}
    >
      <Block title={t('funnelTitle')}>
        <ol className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
          <li>
            <Stat
              label={t('requests')}
              value={r.created}
              note={t('pending', { count: r.pending })}
            />
          </li>
          <li>
            <Stat label={t('accepted')} value={r.accepted} note={percent(r.acceptanceRateBp)} />
          </li>
          <li>
            <Stat label={t('confirmed')} value={b.confirmed} note={percent(b.conversionRateBp)} />
          </li>
          <li>
            <Stat label={t('cancelled')} value={b.cancelled} note={percent(b.cancellationRateBp)} />
          </li>
        </ol>
        <div className="mt-md grid gap-lg md:grid-cols-2">
          <Meter
            label={t('conversion')}
            basisPoints={b.conversionRateBp}
            formatted={percent(b.conversionRateBp)}
          />
          <Meter
            label={t('cancellation')}
            basisPoints={b.cancellationRateBp}
            formatted={percent(b.cancellationRateBp)}
            invert
          />
        </div>
        <p className="mt-md text-body-sm text-ink-3">
          {t('lost', { declined: r.declined, expired: r.expired, withdrawn: r.withdrawn })}
        </p>
      </Block>
      {table(t('byCourse'), report.bySpecialization, true)}
      {table(t('byPackage'), report.byPackage, false)}
    </ReportShell>
  );
}

export default function FunnelPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Funnel searchParams={searchParams} />
    </Suspense>
  );
}
