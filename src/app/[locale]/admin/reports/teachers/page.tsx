import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { dateParam, one, type SearchParams } from '@/components/admin-ops/page-utils';
import { RangeForm } from '@/components/admin-ops/range-form';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Notice } from '@/components/ui/notice';
import {
  getTeachersReport,
  TEACHER_REPORT_STATUSES,
  type TeacherReportStatus,
} from '@/lib/api/reports';
import { reportCsvHref } from '@/lib/api/reports-shared';
import { SPECIALIZATIONS } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';
import { CsvLink } from '@/components/reports/filters';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('teachers') };
}

/** Per-Ustad delivery, absences, earnings and balances (PRD §17, §18). */
async function Teachers({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('teachers')} />;
  }
  const t = await getTranslations('adminOps.reports.teachers');
  const tReports = await getTranslations('adminOps.reports');
  const tCommon = await getTranslations('adminOps.common');
  const tStatus = await getTranslations('enums.teacherStatus');
  const tRank = await getTranslations('enums.rankInternal');
  const format = await getFormatter();
  const params = await searchParams;
  const qRaw = one(params.q)?.trim();
  const q = qRaw && qRaw.length >= 2 ? qRaw.slice(0, 100) : undefined;
  const statusRaw = one(params.status);
  const status = TEACHER_REPORT_STATUSES.find((s) => s === statusRaw) as
    TeacherReportStatus | undefined;
  const from = dateParam(params.from);
  const to = dateParam(params.to);
  const cursor = one(params.cursor);
  const courseRaw = one(params.specialization);
  const specialization = SPECIALIZATIONS.find((s) => s === courseRaw);
  const report = await getTeachersReport({
    from,
    to,
    q,
    status,
    specialization,
    cursor,
    limit: 25,
  });
  const tCourse = await getTranslations('enums.specialization');
  const tQuality = await getTranslations('reports.quality');
  const tFilters = await getTranslations('reports.filters');
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const money = (minor: number, currency: string) =>
    format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
  const rankLabel = (rank: string | null) =>
    rank && tRank.has(rank as 'CERTIFIED') ? tRank(rank as 'CERTIFIED') : '—';
  const statusLabel = (value: string) =>
    tStatus.has(value as 'ACTIVE') ? tStatus(value as 'ACTIVE') : value;

  return (
    <>
      <ModuleHeader
        module="reports"
        current="teachers"
        viewer={viewer}
        actions={
          <CsvLink
            href={reportCsvHref('teachers', {
              from: report.range.from,
              to: report.range.to,
              q,
              status,
              specialization,
            })}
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
      >
        <div className="space-y-1.5">
          <Label htmlFor="teachers-q" className="text-body-sm text-ink-2">
            {t('search')}
          </Label>
          <Input
            id="teachers-q"
            name="q"
            type="search"
            dir="auto"
            defaultValue={q ?? ''}
            placeholder={t('searchPlaceholder')}
            minLength={2}
            maxLength={100}
            className="w-52"
          />
        </div>
        <div className="w-48 space-y-1.5">
          <Label htmlFor="teachers-status" className="text-body-sm text-ink-2">
            {tCommon('status')}
          </Label>
          <NativeSelect id="teachers-status" name="status" defaultValue={status ?? ''}>
            <option value="">{t('allStatuses')}</option>
            {TEACHER_REPORT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {statusLabel(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="w-44 space-y-1.5">
          <Label htmlFor="teachers-course" className="text-body-sm text-ink-2">
            {tFilters('course')}
          </Label>
          <NativeSelect
            id="teachers-course"
            name="specialization"
            defaultValue={specialization ?? ''}
          >
            <option value="">{tFilters('allCourses')}</option>
            {SPECIALIZATIONS.map((value) => (
              <option key={value} value={value}>
                {tCourse(value)}
              </option>
            ))}
          </NativeSelect>
        </div>
      </RangeForm>

      {report.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={report.items}
          rowKey={(r) => r.teacherId}
          columns={[
            {
              key: 'ustad',
              header: t('ustad'),
              cell: (r) => (
                <span className="block">
                  <span dir="auto">{r.displayName}</span>
                  <span className="block text-body-sm font-normal text-ink-3">
                    {statusLabel(r.status)} · {rankLabel(r.rank)}
                  </span>
                </span>
              ),
            },
            {
              key: 'rating',
              header: t('rating'),
              numeric: true,
              hideBelow: 'md',
              cell: (r) =>
                r.rating.average === null ? (
                  <span className="text-ink-3">{t('noRating')}</span>
                ) : (
                  t('ratingValue', {
                    average: format.number(r.rating.average, { maximumFractionDigits: 1 }),
                    count: r.rating.count,
                  })
                ),
            },
            {
              key: 'completed',
              header: t('completed'),
              numeric: true,
              cell: (r) => (
                <span className="block">
                  <span className="text-ink-1">{r.completed}</span>
                  <span className="block text-body-sm text-ink-3">
                    {t('lifetime', { count: r.lifetimeCompletedClasses })}
                  </span>
                </span>
              ),
            },
            {
              key: 'absent',
              header: t('ustadNoShows'),
              numeric: true,
              hideBelow: 'sm',
              cell: (r) => (
                <span className={r.ustadNoShows > 0 ? 'font-medium text-danger' : undefined}>
                  {r.ustadNoShows}
                </span>
              ),
            },
            {
              key: 'earned',
              header: t('earned'),
              numeric: true,
              hideBelow: 'md',
              cell: (r) => (
                <span className="block">
                  <Money minor={r.earnedNetMinor} currency={r.currency} className="text-ink-1" />
                  <span className="block text-body-sm text-ink-3">
                    {t('commission')}: {money(r.commissionMinor, r.currency)}
                  </span>
                </span>
              ),
            },
            {
              key: 'quality',
              header: tQuality('column'),
              numeric: true,
              hideBelow: 'lg',
              cell: (r) =>
                r.qualityScore === null ? <span className="text-ink-3">—</span> : r.qualityScore,
            },
            {
              key: 'balance',
              header: t('balance'),
              numeric: true,
              hideBelow: 'lg',
              cell: (r) =>
                t('balanceValue', {
                  available: money(r.availableBalanceMinor, r.currency),
                  pending: money(r.pendingBalanceMinor, r.currency),
                }),
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/reports/teachers"
        query={{ from, to, q, status, specialization }}
        cursor={cursor}
        nextCursor={report.nextCursor}
      />
    </>
  );
}

export default function TeachersReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Teachers searchParams={searchParams} />
    </Suspense>
  );
}
