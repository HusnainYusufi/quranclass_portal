import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ColumnChart, Meter } from '@/components/admin-ops/charts';
import { Block, Stat } from '@/components/admin-ops/facts';
import { OpsTable } from '@/components/admin-ops/ops-table';
import type { SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { readFilters } from '@/components/reports/filters';
import { reportFormat } from '@/components/reports/format';
import { ReportShell } from '@/components/reports/report-shell';
import { getRetentionReport } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('retention') };
}

/** Monthly renewals, churn and active learners (PRD §31). */
async function Retention({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('retention')} />;
  }
  const t = await getTranslations('reports.retention');
  const filters = await readFilters(searchParams);
  const report = await getRetentionReport(filters);
  const { percent, month } = await reportFormat();
  const totals = report.totals;
  return (
    <ReportShell
      current="retention"
      viewer={viewer}
      csv="retention"
      filters={filters}
      fields={['teacher', 'course', 'package', 'country']}
      range={report.range}
    >
      <Block title={t('title')}>
        <div className="grid gap-sm sm:grid-cols-3">
          <Stat label={t('due')} value={totals.renewalsDue} />
          <Stat label={t('renewed')} value={totals.renewed} />
          <Stat label={t('churned')} value={totals.churned} />
        </div>
        <div className="mt-md max-w-md">
          <Meter
            label={t('retention')}
            basisPoints={totals.retentionBp}
            formatted={percent(totals.retentionBp)}
          />
        </div>
        <div className="mt-lg">
          <ColumnChart
            mode="stacked"
            label={t('chartLabel')}
            formatTick={(v) => String(Math.round(v))}
            series={[
              { key: 'renewed', label: t('renewed'), swatch: 'bg-green' },
              { key: 'churned', label: t('churned'), swatch: 'bg-danger' },
            ]}
            columns={report.months.map((m) => ({
              key: m.month,
              label: month(m.month),
              values: { renewed: m.renewed, churned: m.churned },
            }))}
          />
        </div>
        <p className="mt-sm text-body-sm text-ink-3">{t('definition')}</p>
      </Block>
      <OpsTable
        caption={t('caption')}
        rows={report.months}
        rowKey={(m) => m.month}
        columns={[
          { key: 'month', header: t('month'), cell: (m) => month(m.month) },
          { key: 'active', header: t('active'), numeric: true, cell: (m) => m.activeStudents },
          { key: 'due', header: t('due'), numeric: true, cell: (m) => m.renewalsDue },
          { key: 'renewed', header: t('renewed'), numeric: true, cell: (m) => m.renewed },
          { key: 'churned', header: t('churned'), numeric: true, cell: (m) => m.churned },
          {
            key: 'rate',
            header: t('retention'),
            numeric: true,
            cell: (m) => percent(m.retentionBp),
          },
        ]}
      />
    </ReportShell>
  );
}

export default function RetentionPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Retention searchParams={searchParams} />
    </Suspense>
  );
}
