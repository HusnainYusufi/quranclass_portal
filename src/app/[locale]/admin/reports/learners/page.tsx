import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Pager } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { readFilters } from '@/components/reports/filters';
import { reportFormat } from '@/components/reports/format';
import { ReportShell } from '@/components/reports/report-shell';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { getStudentsReport } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('learners') };
}

/** Per learner: attendance, assessments and certificates in the range (PRD §31). */
async function Learners({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('learners')} />;
  }
  const t = await getTranslations('reports.learners');
  const tCourse = await getTranslations('enums.specialization');
  const filters = await readFilters(searchParams);
  const params = await searchParams;
  const qRaw = one(params.q)?.trim();
  const q = qRaw && qRaw.length >= 2 ? qRaw.slice(0, 100) : undefined;
  const cursor = one(params.cursor);
  const report = await getStudentsReport({ ...filters, q, cursor, limit: 25 });
  const { percent, format } = await reportFormat();
  return (
    <ReportShell
      current="learners"
      viewer={viewer}
      csv="students"
      filters={{ ...filters, q }}
      fields={['teacher', 'course', 'package', 'country']}
      range={report.range}
      extraFields={
        <div className="space-y-1.5">
          <Label htmlFor="learners-q" className="text-body-sm text-ink-2">
            {t('search')}
          </Label>
          <Input
            id="learners-q"
            name="q"
            type="search"
            dir="auto"
            defaultValue={q ?? ''}
            minLength={2}
            maxLength={100}
            className="w-48"
          />
        </div>
      }
    >
      {report.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={report.items}
          rowKey={(r) => r.studentId}
          columns={[
            {
              key: 'learner',
              header: t('learner'),
              cell: (r) => (
                <span className="block">
                  <Link
                    href={`/admin/reports/learners/${r.studentId}`}
                    className="hover:underline"
                    dir="auto"
                  >
                    {r.fullName}
                  </Link>
                  <span className="block text-body-sm font-normal text-ink-3">
                    {tCourse(r.learningObjective)}
                    {r.country ? ` · ${r.country}` : ''}
                  </span>
                </span>
              ),
            },
            {
              key: 'attendance',
              header: t('attendance'),
              numeric: true,
              cell: (r) => (
                <span className="block">
                  {percent(r.attendanceRateBp)}
                  <span className="block text-body-sm text-ink-3">
                    {t('classes', { completed: r.completed, finalized: r.finalized })}
                  </span>
                </span>
              ),
            },
            {
              key: 'assessments',
              header: t('assessments'),
              numeric: true,
              hideBelow: 'sm',
              cell: (r) => (
                <span className="block">
                  {r.assessmentsSubmitted}
                  <span className="block text-body-sm text-ink-3">
                    {t('passed', { passed: r.passed, revision: r.needsRevision })}
                  </span>
                </span>
              ),
            },
            {
              key: 'last',
              header: t('lastAssessment'),
              hideBelow: 'md',
              cell: (r) =>
                r.lastAssessmentAt
                  ? format.dateTime(new Date(r.lastAssessmentAt), { dateStyle: 'medium' })
                  : '—',
            },
            {
              key: 'certificates',
              header: t('certificates'),
              numeric: true,
              hideBelow: 'lg',
              cell: (r) => r.certificates,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/reports/learners"
        query={{ ...filters, q }}
        cursor={cursor}
        nextCursor={report.nextCursor}
      />
    </ReportShell>
  );
}

export default function LearnersReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Learners searchParams={searchParams} />
    </Suspense>
  );
}
