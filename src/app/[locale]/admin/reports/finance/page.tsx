import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ColumnChart, type ChartSeries } from '@/components/admin-ops/charts';
import { Block, Stat } from '@/components/admin-ops/facts';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { dateParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { RangeForm } from '@/components/admin-ops/range-form';
import { ListSkeleton } from '@/components/admin-ops/states';
import { getFinanceReport, type FinanceTotals } from '@/lib/api/reports';
import { CsvLink } from '@/components/reports/filters';
import { reportCsvHref } from '@/lib/api/reports-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('finance') };
}

const METRICS = [
  'cashInMinor',
  'revenueMinor',
  'refundsMinor',
  'payoutsMinor',
  'netCashMinor',
] as const;
type Metric = (typeof METRICS)[number];
const LABEL: Record<Metric, 'cashIn' | 'revenue' | 'refunds' | 'payouts' | 'netCash'> = {
  cashInMinor: 'cashIn',
  revenueMinor: 'revenue',
  refundsMinor: 'refunds',
  payoutsMinor: 'payouts',
  netCashMinor: 'netCash',
};

/** Money in and out by month (PRD §18 finance reports), from the ledger. */
async function Finance({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('finance')} />;
  }
  const t = await getTranslations('adminOps.reports.finance');
  const tReports = await getTranslations('adminOps.reports');
  const format = await getFormatter();
  const params = await searchParams;
  const report = await getFinanceReport({ from: dateParam(params.from), to: dateParam(params.to) });
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const monthLabel = (month: string, style: 'short' | 'long') =>
    format.dateTime(new Date(`${month}-01T00:00:00Z`), {
      month: style,
      ...(style === 'long' ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    });
  const currency = report.totals[0]?.currency ?? 'PKR';
  const totals: FinanceTotals | undefined = report.totals.find((x) => x.currency === currency);
  const compact = (minor: number) =>
    format.number(minor / 100, { notation: 'compact', maximumFractionDigits: 1 });
  const series: ChartSeries[] = [
    { key: 'cashInMinor', label: t('cashIn'), swatch: 'bg-green' },
    { key: 'refundsMinor', label: t('refunds'), swatch: 'bg-danger/70' },
    { key: 'payoutsMinor', label: t('payouts'), swatch: 'bg-gold' },
  ];
  const monthTotals = report.months.map((m) => ({
    month: m.month,
    totals: m.totals.find((x) => x.currency === currency),
  }));

  return (
    <>
      <ModuleHeader
        module="reports"
        current="finance"
        viewer={viewer}
        actions={
          <CsvLink
            href={reportCsvHref('finance', { from: report.range.from, to: report.range.to })}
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

      {!totals ? (
        <p className="rounded-2xl border border-rule bg-paper-raised p-lg text-body-sm text-ink-3">
          {t('noMoney')}
        </p>
      ) : (
        <>
          <h2 className="sr-only">{t('totalsTitle')}</h2>
          <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-5">
            {METRICS.map((metric) => (
              <Stat
                key={metric}
                label={t(LABEL[metric])}
                value={<Money minor={totals[metric]} currency={currency} />}
              />
            ))}
          </div>

          <Block title={t('chartTitle')} className="mt-md">
            <p className="-mt-sm mb-md text-body-sm text-ink-3">
              {t('chartDescription', { currency })}
            </p>
            <ColumnChart
              mode="grouped"
              series={series}
              label={t('chartDescription', { currency })}
              formatTick={compact}
              minColumnWidth="min-w-8"
              columns={monthTotals.map((m) => ({
                key: m.month,
                label: monthLabel(m.month, 'short'),
                values: {
                  cashInMinor: m.totals?.cashInMinor ?? 0,
                  refundsMinor: m.totals?.refundsMinor ?? 0,
                  payoutsMinor: m.totals?.payoutsMinor ?? 0,
                },
              }))}
            />
          </Block>

          <div className="mt-md overflow-x-auto rounded-2xl border border-rule bg-paper-raised">
            <table className="w-full min-w-[40rem] text-body-sm">
              <caption className="px-md pt-md text-start text-body font-medium text-ink-1">
                {t('tableCaption')}
              </caption>
              <thead className="border-b border-rule text-ink-3">
                <tr>
                  <th scope="col" className="px-md py-sm text-start font-medium">
                    {t('month')}
                  </th>
                  {METRICS.map((metric) => (
                    <th key={metric} scope="col" className="px-md py-sm text-end font-medium">
                      {t(LABEL[metric])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {monthTotals.map((m) => (
                  <tr key={m.month}>
                    <th scope="row" className="px-md py-sm text-start font-normal text-ink-1">
                      {monthLabel(m.month, 'long')}
                    </th>
                    {METRICS.map((metric) => (
                      <td key={metric} className="px-md py-sm text-end text-ink-2">
                        {m.totals ? <Money minor={m.totals[metric]} currency={currency} /> : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-rule-strong font-medium">
                  <th scope="row" className="px-md py-sm text-start">
                    {t('totalsTitle')}
                  </th>
                  {METRICS.map((metric) => (
                    <td key={metric} className="px-md py-sm text-end">
                      <Money minor={totals[metric]} currency={currency} />
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </>
  );
}

export default function FinanceReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Finance searchParams={searchParams} />
    </Suspense>
  );
}
