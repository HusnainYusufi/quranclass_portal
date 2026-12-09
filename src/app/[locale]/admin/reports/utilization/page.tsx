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
import { Link } from '@/i18n/navigation';
import { getUtilizationReport } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('utilization') };
}

/** Booked against offered teaching hours per active Ustad (PRD §31). */
async function Utilization({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('utilization')} />;
  }
  const t = await getTranslations('reports.utilization');
  const filters = await readFilters(searchParams);
  const { from, to, teacherId, specialization } = filters;
  const report = await getUtilizationReport({ from, to, teacherId, specialization });
  const { percent, hours } = await reportFormat();
  return (
    <ReportShell
      current="utilization"
      viewer={viewer}
      csv="utilization"
      filters={{ from, to, teacherId, specialization }}
      fields={['teacher', 'course']}
      range={report.range}
    >
      <Block title={t('title')}>
        <div className="grid gap-sm sm:grid-cols-3">
          <Stat label={t('available')} value={hours(report.totals.availableMinutes)} />
          <Stat label={t('booked')} value={hours(report.totals.bookedMinutes)} />
          <Stat label={t('utilization')} value={percent(report.totals.utilizationBp)} />
        </div>
        <p className="mt-sm text-body-sm text-ink-3">{t('definition')}</p>
      </Block>
      <OpsTable
        caption={t('caption')}
        rows={report.items}
        rowKey={(i) => i.teacherId}
        columns={[
          {
            key: 'ustad',
            header: t('ustad'),
            cell: (i) => (
              <Link href={`/admin/ustads/${i.teacherId}`} className="hover:underline" dir="auto">
                {i.displayName}
              </Link>
            ),
          },
          {
            key: 'available',
            header: t('available'),
            numeric: true,
            hideBelow: 'sm',
            cell: (i) => hours(i.availableMinutes),
          },
          {
            key: 'booked',
            header: t('booked'),
            numeric: true,
            cell: (i) => hours(i.bookedMinutes),
          },
          {
            key: 'completed',
            header: t('completed'),
            numeric: true,
            hideBelow: 'md',
            cell: (i) => hours(i.completedMinutes),
          },
          {
            key: 'rate',
            header: t('utilization'),
            cell: (i) => (
              <div className="min-w-32">
                <Meter
                  label={i.displayName}
                  basisPoints={i.utilizationBp}
                  formatted={percent(i.utilizationBp)}
                />
              </div>
            ),
          },
        ]}
      />
    </ReportShell>
  );
}

export default function UtilizationPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Utilization searchParams={searchParams} />
    </Suspense>
  );
}
