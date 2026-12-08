import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { BarList, Meter } from '@/components/admin-ops/charts';
import { Block, Stat } from '@/components/admin-ops/facts';
import { OpsTable } from '@/components/admin-ops/ops-table';
import type { SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { readFilters } from '@/components/reports/filters';
import { reportFormat } from '@/components/reports/format';
import { ReportShell } from '@/components/reports/report-shell';
import { getSupportReport } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('support') };
}

/** Ticket volume, first response against targets, resolution time, complaint findings (PRD §22, §31). */
async function Support({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('support')} />;
  }
  const t = await getTranslations('reports.support');
  const tCategory = await getTranslations('adminTrust.enums.ticketCategory');
  const tPriority = await getTranslations('adminTrust.enums.ticketPriority');
  const filters = await readFilters(searchParams);
  const { from, to } = filters;
  const report = await getSupportReport({ from, to });
  const { percent, decimal, format } = await reportFormat();
  const duration = (minutes: number | null) =>
    minutes === null
      ? '—'
      : minutes < 120
        ? t('minutes', { count: minutes })
        : t('hours', { count: format.number(minutes / 60, { maximumFractionDigits: 1 }) });
  const category = (key: string) =>
    tCategory.has(key as 'GENERAL') ? tCategory(key as 'GENERAL') : key;
  const priority = (key: string) =>
    tPriority.has(key as 'NORMAL') ? tPriority(key as 'NORMAL') : key;
  return (
    <ReportShell
      current="support"
      viewer={viewer}
      csv="support"
      filters={{ from, to }}
      fields={[]}
      range={report.range}
    >
      <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t('opened')} value={report.opened} />
        <Stat label={t('resolved')} value={report.resolved} />
        <Stat
          label={t('openNow')}
          value={report.openNow}
          tone={report.openNow > 0 ? 'act' : 'plain'}
        />
        <Stat
          label={t('medianResolution')}
          value={
            report.resolution.medianHours === null
              ? '—'
              : t('hours', { count: decimal(report.resolution.medianHours) })
          }
          note={
            report.resolution.p90Hours === null
              ? undefined
              : t('p90', { value: t('hours', { count: decimal(report.resolution.p90Hours) }) })
          }
        />
      </div>
      <div className="grid gap-md lg:grid-cols-2">
        <Block title={t('firstResponseTitle')}>
          <Meter
            label={t('withinTarget')}
            basisPoints={report.firstResponse.withinTargetBp}
            formatted={percent(report.firstResponse.withinTargetBp)}
          />
          <p className="mt-sm text-body-sm text-ink-2">
            {t('responseTimes', {
              median: duration(report.firstResponse.medianMinutes),
              p90: duration(report.firstResponse.p90Minutes),
            })}
          </p>
        </Block>
        <Block title={t('complaintsTitle')}>
          <div className="grid grid-cols-3 gap-sm">
            <Stat label={t('verified')} value={report.complaints.verified} />
            <Stat label={t('notVerified')} value={report.complaints.notVerified} />
            <Stat
              label={t('undecided')}
              value={report.complaints.undecided}
              tone={report.complaints.undecided > 0 ? 'act' : 'plain'}
            />
          </div>
        </Block>
      </div>
      <Block title={t('byCategory')}>
        {report.byCategory.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('none')}</p>
        ) : (
          <BarList
            items={report.byCategory.map((c) => ({
              key: c.category,
              label: category(c.category),
              value: c.opened,
            }))}
          />
        )}
      </Block>
      <OpsTable
        caption={t('byPriority')}
        rows={report.byPriority}
        rowKey={(p) => p.priority}
        columns={[
          { key: 'priority', header: t('priority'), cell: (p) => priority(p.priority) },
          { key: 'target', header: t('target'), cell: (p) => duration(p.targetMinutes) },
          { key: 'opened', header: t('opened'), numeric: true, cell: (p) => p.opened },
          { key: 'responded', header: t('responded'), numeric: true, cell: (p) => p.responded },
          {
            key: 'within',
            header: t('withinTarget'),
            numeric: true,
            cell: (p) =>
              percent(p.responded > 0 ? Math.round((p.withinTarget * 10_000) / p.responded) : null),
          },
        ]}
      />
    </ReportShell>
  );
}

export default function SupportReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Support searchParams={searchParams} />
    </Suspense>
  );
}
