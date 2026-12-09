import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { LearningNav } from '@/components/admin-trust/curriculum/learning-nav';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  one,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { HifzExamStatusChip } from '@/components/lms/learner-report';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listHifzExams } from '@/lib/api/lms';
import { HIFZ_EXAM_STATUSES, type HifzExamStatus } from '@/lib/api/lms-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.admin');
  return { title: t('tabHifz') };
}

type View = HifzExamStatus | 'all';
const VIEWS: View[] = [...HIFZ_EXAM_STATUSES, 'all'];

/** Hifz exams across learners (PRD §15): scheduled, decided and cancelled. */
async function HifzExams({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('assessments.review') && !viewer.can('certificates.approve')) {
    return <Forbidden title={tAdmin('curriculum')} />;
  }
  const t = await getTranslations('lms.admin.hifz');
  const tAdminLms = await getTranslations('lms.admin');
  const tStatus = await getTranslations('lms.hifz.status');
  const format = await getFormatter();
  const params = await searchParams;
  const view = VIEWS.find((value) => value === one(params.view)) ?? 'SCHEDULED';
  const studentId = uuidParam(params.studentId);
  const cursor = uuidParam(params.cursor);
  const page = await listHifzExams({
    status: view === 'all' ? undefined : view,
    studentId,
    cursor,
    limit: 25,
  });
  const base = '/admin/curriculum/hifz-exams';
  const chips: Chip[] = VIEWS.map((value) => ({
    key: value,
    label: value === 'all' ? t('all') : tStatus(value),
    href: { pathname: base, query: compact({ studentId, view: value }) },
    current: value === view,
  }));

  return (
    <>
      <PageHeader eyebrow={tAdmin('curriculum')} title={tAdminLms('tabHifz')} />
      <LearningNav
        current="hifz"
        curricula={viewer.can('curriculum.manage')}
        assessments={viewer.can('assessments.review')}
        hifz
      />
      <FilterChips label={t('views')} chips={chips} />
      {studentId && (
        <p className="mb-md text-body-sm text-ink-2">
          {t('scoped')}{' '}
          <Link
            href={{ pathname: base, query: { view } }}
            className="text-green underline-offset-4 hover:underline"
          >
            {t('clearScope')}
          </Link>
        </p>
      )}
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('caption')}>
          <THead>
            <Th>{t('learner')}</Th>
            <Th className="hidden sm:table-cell">{t('exam')}</Th>
            <Th className="hidden md:table-cell">{t('examiner')}</Th>
            <Th>{t('status')}</Th>
            <Th className="w-10">
              <span className="sr-only">{t('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((exam) => (
              <tr key={exam.id} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm">
                  <RowLink href={`${base}/${exam.id}`}>
                    <span dir="auto">{exam.studentName ?? t('unnamed')}</span>
                  </RowLink>
                  <span className="block text-body-sm text-ink-3">
                    {format.dateTime(new Date(exam.scheduledFor), {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: viewer.me.timezone,
                    })}
                  </span>
                </td>
                <td className="hidden px-md py-sm text-body-sm text-ink-2 sm:table-cell">
                  {exam.kind === 'COMPLETE'
                    ? t('kindName.COMPLETE')
                    : t('juzList', { juz: exam.juz.join(', ') })}
                </td>
                <td className="hidden px-md py-sm text-body-sm text-ink-2 md:table-cell" dir="auto">
                  {exam.examinerName ?? '—'}
                </td>
                <td className="px-md py-sm">
                  <HifzExamStatusChip status={exam.status} />
                </td>
                <td className="px-md py-sm">
                  <RowChevron />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <Pager
        first={cursor ? { pathname: base, query: compact({ view, studentId }) } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: compact({ view, studentId, cursor: page.nextCursor }) }
            : undefined
        }
        firstLabel={t('first')}
        nextLabel={t('next')}
      />
    </>
  );
}

export default function HifzExamsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="block h-96 w-full rounded-xl" />}>
      <HifzExams searchParams={searchParams} />
    </Suspense>
  );
}
