import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ColumnChart, Meter, type ChartSeries } from '@/components/admin-ops/charts';
import { Block, Stat } from '@/components/admin-ops/facts';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { dateParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { RangeForm } from '@/components/admin-ops/range-form';
import { ListSkeleton } from '@/components/admin-ops/states';
import { getClassesReport } from '@/lib/api/reports';
import { CsvLink } from '@/components/reports/filters';
import { reportCsvHref } from '@/lib/api/reports-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('classes') };
}

const OUTCOMES = [
  'completed',
  'studentNoShows',
  'ustadNoShows',
  'bothAbsent',
  'interrupted',
] as const;
const SWATCH: Record<(typeof OUTCOMES)[number], string> = {
  completed: 'bg-green',
  studentNoShows: 'bg-gold',
  ustadNoShows: 'bg-danger/75',
  bothAbsent: 'bg-ink-4',
  interrupted: 'bg-warn',
};

/** Attendance outcomes by day and call quality (PRD §11, §18; ARCHITECTURE §5.7). */
async function Classes({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('classes')} />;
  }
  const t = await getTranslations('adminOps.reports.classes');
  const tReports = await getTranslations('adminOps.reports');
  const format = await getFormatter();
  const params = await searchParams;
  const report = await getClassesReport({ from: dateParam(params.from), to: dateParam(params.to) });
  const day = (iso: string, style: 'medium' | 'axis' = 'medium') =>
    format.dateTime(
      new Date(`${iso}T00:00:00Z`),
      style === 'axis'
        ? { day: 'numeric', month: 'short', timeZone: 'UTC' }
        : { dateStyle: 'medium', timeZone: 'UTC' },
    );
  const percent = (bp: number | null) =>
    bp === null
      ? tReports('noData')
      : format.number(bp / 10_000, { style: 'percent', maximumFractionDigits: 1 });
  const ms = (value: number | null) => (value === null ? tReports('noData') : t('ms', { value }));
  const seconds = (value: number | null) =>
    value === null
      ? tReports('noData')
      : t('seconds', { value: format.number(value / 1000, { maximumFractionDigits: 1 }) });
  const s = report.sessions;
  const series: ChartSeries[] = OUTCOMES.map((key) => ({
    key,
    label: t(key),
    swatch: SWATCH[key],
  }));
  const finished = OUTCOMES.reduce((sum, key) => sum + s[key], 0);
  const every = Math.max(1, Math.ceil(report.byDay.length / 12));
  const q = report.quality;

  return (
    <>
      <ModuleHeader
        module="reports"
        current="classes"
        viewer={viewer}
        actions={
          <CsvLink
            href={reportCsvHref('classes', { from: report.range.from, to: report.range.to })}
          />
        }
      />
      <RangeForm
        from={report.range.from}
        to={report.range.to}
        shown={tReports('rangeShown', {
          from: day(report.range.from),
          to: day(report.range.to),
          zone: report.range.timeZone,
        })}
      />

      <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-rule bg-paper-raised p-md sm:col-span-2">
          <Meter
            label={t('attendanceRate')}
            basisPoints={s.attendanceRateBp}
            formatted={percent(s.attendanceRateBp)}
          />
        </div>
        <Stat label={t('completed')} value={s.completed} />
        <Stat label={t('interruptionEvents')} value={s.interruptionEvents} />
        <Stat label={t('studentNoShows')} value={s.studentNoShows} />
        <Stat label={t('ustadNoShows')} value={s.ustadNoShows} />
        <Stat
          label={t('underReview')}
          value={s.underReview}
          tone={s.underReview > 0 ? 'act' : 'plain'}
        />
        <Stat
          label={t('cancelled')}
          value={s.cancelled}
          note={`${t('rescheduled')}: ${s.rescheduled}`}
        />
      </div>

      <Block title={t('chartTitle')} className="mt-md">
        {finished === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noClasses')}</p>
        ) : (
          <>
            <p className="-mt-sm mb-md text-body-sm text-ink-3">{t('chartDescription')}</p>
            <ColumnChart
              mode="stacked"
              series={series}
              label={t('chartDescription')}
              formatTick={(value) => format.number(value, { maximumFractionDigits: 0 })}
              columns={report.byDay.map((d, index) => ({
                key: d.date,
                label: index % every === 0 ? day(d.date, 'axis') : '',
                values: Object.fromEntries(OUTCOMES.map((key) => [key, d[key]])),
              }))}
            />
            <details className="mt-md">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-body-sm font-medium text-green">
                {t('tableCaption')}
              </summary>
              <div className="mt-sm overflow-x-auto">
                <table className="w-full min-w-[36rem] text-body-sm">
                  <caption className="sr-only">{t('tableCaption')}</caption>
                  <thead className="border-b border-rule text-ink-3">
                    <tr>
                      <th scope="col" className="py-sm pe-md text-start font-medium">
                        {t('date')}
                      </th>
                      {OUTCOMES.map((key) => (
                        <th key={key} scope="col" className="px-sm py-sm text-end font-medium">
                          {t(key)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule tabular">
                    {report.byDay.map((d) => (
                      <tr key={d.date}>
                        <th scope="row" className="py-1.5 pe-md text-start font-normal text-ink-1">
                          {day(d.date)}
                        </th>
                        {OUTCOMES.map((key) => (
                          <td key={key} className="px-sm py-1.5 text-end text-ink-2">
                            {d[key]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </Block>

      <Block title={t('qualityTitle')} className="mt-md">
        {q.samples === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noQuality')}</p>
        ) : (
          <>
            <p className="-mt-sm mb-md text-body-sm text-ink-3">
              {t('samples', { samples: q.samples, sessions: q.sessionsSampled })}
            </p>
            <div className="grid gap-lg md:grid-cols-2">
              <dl className="grid grid-cols-2 gap-sm">
                {[
                  { label: t('avgRtt'), value: ms(q.avgRttMs) },
                  { label: t('p95Rtt'), value: ms(q.p95RttMs) },
                  { label: t('jitter'), value: ms(q.avgJitterMs) },
                  { label: t('loss'), value: percent(q.avgPacketLossBp) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-paper-sunken p-sm">
                    <dt className="text-body-sm text-ink-3">{item.label}</dt>
                    <dd className="mt-0.5 headline tabular text-h3" dir="ltr">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-md">
                <Meter
                  label={t('poorShare')}
                  basisPoints={q.poorShareBp}
                  formatted={percent(q.poorShareBp)}
                  invert
                />
                <Meter
                  label={t('audioOnly')}
                  basisPoints={q.audioOnlyShareBp}
                  formatted={percent(q.audioOnlyShareBp)}
                  invert
                />
              </div>
            </div>
          </>
        )}
      </Block>

      <Block title={t('joinsTitle')} className="mt-md">
        {!report.joins || report.joins.attempts === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noJoins')}</p>
        ) : (
          <>
            <p className="-mt-sm mb-md text-body-sm text-ink-3">
              {t('joinAttempts', { count: report.joins.attempts })}
            </p>
            <div className="grid gap-lg md:grid-cols-2">
              <dl className="grid grid-cols-2 gap-sm">
                {[
                  { label: t('p50Join'), value: seconds(report.joins.p50JoinMs) },
                  { label: t('p95Join'), value: seconds(report.joins.p95JoinMs) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-paper-sunken p-sm">
                    <dt className="text-body-sm text-ink-3">{item.label}</dt>
                    <dd className="mt-0.5 headline tabular text-h3" dir="ltr">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-md">
                <Meter
                  label={t('joinFailures')}
                  basisPoints={report.joins.failureRateBp}
                  formatted={percent(report.joins.failureRateBp)}
                  invert
                />
                <Meter
                  label={t('relayShare')}
                  basisPoints={report.joins.relayShareBp}
                  formatted={percent(report.joins.relayShareBp)}
                />
                <Meter
                  label={t('weakNetworkShare')}
                  basisPoints={report.joins.weakNetworkShareBp}
                  formatted={percent(report.joins.weakNetworkShareBp)}
                  invert
                />
              </div>
            </div>
          </>
        )}
      </Block>
    </>
  );
}

export default function ClassesReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Classes searchParams={searchParams} />
    </Suspense>
  );
}
