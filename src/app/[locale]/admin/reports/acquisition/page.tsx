import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ColumnChart, Meter } from '@/components/admin-ops/charts';
import { Block, Stat } from '@/components/admin-ops/facts';
import type { SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { readFilters } from '@/components/reports/filters';
import { reportFormat } from '@/components/reports/format';
import { ReportShell } from '@/components/reports/report-shell';
import { getAcquisitionReport } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('acquisition') };
}

/** Learner registrations to paid bookings, and Ustad applications to decisions (PRD §31). */
async function Acquisition({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('acquisition')} />;
  }
  const t = await getTranslations('reports.acquisition');
  const filters = await readFilters(searchParams);
  const { from, to, country } = filters;
  const report = await getAcquisitionReport({ from, to, country });
  const { percent, day, decimal } = await reportFormat();
  const s = report.students;
  const a = report.teachers;
  return (
    <ReportShell
      current="acquisition"
      viewer={viewer}
      csv="acquisition"
      filters={{ from, to, country }}
      fields={['country']}
      range={report.range}
    >
      <Block title={t('studentsTitle')}>
        <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={t('registered')} value={s.registered} />
          <Stat label={t('phoneVerified')} value={s.phoneVerified} />
          <Stat label={t('onboarded')} value={s.onboarded} />
          <Stat label={t('converted')} value={s.converted} note={percent(s.conversionRateBp)} />
        </div>
        <div className="mt-md max-w-md">
          <Meter
            label={t('conversion')}
            basisPoints={s.conversionRateBp}
            formatted={percent(s.conversionRateBp)}
          />
        </div>
        {report.byWeek.length > 0 && (
          <div className="mt-lg">
            <ColumnChart
              mode="grouped"
              label={t('chartLabel')}
              formatTick={(v) => String(Math.round(v))}
              series={[
                { key: 'registered', label: t('registered'), swatch: 'bg-ink-4' },
                { key: 'onboarded', label: t('onboarded'), swatch: 'bg-gold' },
                { key: 'converted', label: t('converted'), swatch: 'bg-green' },
              ]}
              columns={report.byWeek.map((w) => ({
                key: w.week,
                label: day(w.week),
                values: {
                  registered: w.registered,
                  onboarded: w.onboarded,
                  converted: w.converted,
                },
              }))}
            />
          </div>
        )}
      </Block>
      <Block title={t('ustadsTitle')}>
        <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={t('submitted')} value={a.submitted} />
          <Stat label={t('approved')} value={a.approved} note={percent(a.approvalRateBp)} />
          <Stat label={t('rejected')} value={a.rejected} />
          <Stat label={t('inReview')} value={a.inReview} tone={a.inReview > 0 ? 'act' : 'plain'} />
        </div>
        <p className="mt-md text-body-sm text-ink-2">
          {a.medianDaysToDecision === null
            ? t('noDecisions')
            : t('medianDays', { days: decimal(a.medianDaysToDecision) })}
        </p>
      </Block>
    </ReportShell>
  );
}

export default function AcquisitionPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Acquisition searchParams={searchParams} />
    </Suspense>
  );
}
