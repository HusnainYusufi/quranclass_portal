import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { BarList, ColumnChart } from '@/components/admin-ops/charts';
import { Block, Facts, Stat } from '@/components/admin-ops/facts';
import type { SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { readFilters } from '@/components/reports/filters';
import { reportFormat } from '@/components/reports/format';
import { ReportShell } from '@/components/reports/report-shell';
import { getReviewsReport, type ReviewDimensionAverages } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('reviews') };
}

const DIMENSIONS: (keyof ReviewDimensionAverages)[] = [
  'teachingQuality',
  'quranKnowledge',
  'communication',
  'punctuality',
  'professionalism',
];

/** Review volume, averages, stars and the five sub-ratings (PRD §21, §31). */
async function Reviews({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('reviews')} />;
  }
  const t = await getTranslations('reports.reviews');
  const tDim = await getTranslations('reports.dimensions');
  const filters = await readFilters(searchParams);
  const { from, to, teacherId } = filters;
  const report = await getReviewsReport({ from, to, teacherId });
  const { decimal, month } = await reportFormat();
  return (
    <ReportShell
      current="reviews"
      viewer={viewer}
      csv="reviews"
      filters={{ from, to, teacherId }}
      fields={['teacher']}
      range={report.range}
    >
      <div className="grid gap-sm sm:grid-cols-3">
        <Stat label={t('average')} value={decimal(report.average)} note={t('outOf')} />
        <Stat label={t('published')} value={report.published} />
        <Stat label={t('hidden')} value={report.hidden} />
      </div>
      <div className="grid gap-md lg:grid-cols-2">
        <Block title={t('stars')}>
          <BarList
            items={[...report.distribution].reverse().map((d) => ({
              key: String(d.stars),
              label: t('starsLabel', { count: d.stars }),
              value: d.count,
            }))}
          />
        </Block>
        <Block title={t('dimensionsTitle')}>
          <Facts
            items={DIMENSIONS.map((key) => ({
              label: tDim(key),
              value:
                report.dimensions[key] === null
                  ? t('noDimensions')
                  : decimal(report.dimensions[key]),
            }))}
          />
        </Block>
      </div>
      <Block title={t('byMonth')}>
        <ColumnChart
          mode="grouped"
          label={t('chartLabel')}
          formatTick={(v) => String(Math.round(v))}
          series={[{ key: 'count', label: t('published'), swatch: 'bg-green' }]}
          columns={report.byMonth.map((m) => ({
            key: m.month,
            label: month(m.month),
            values: { count: m.count },
          }))}
        />
      </Block>
    </ReportShell>
  );
}

export default function ReviewsReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Reviews searchParams={searchParams} />
    </Suspense>
  );
}
