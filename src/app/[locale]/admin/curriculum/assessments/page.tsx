import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { LearningNav } from '@/components/admin-trust/curriculum/learning-nav';
import { RESULT_TONE } from '@/components/admin-trust/curriculum/result-tone';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  ShortId,
  THead,
  Th,
  compact,
  one,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { AssessmentStatusPill } from '@/components/admin-trust/status';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listAdminAssessments, type AssessmentStatus } from '@/lib/api/admin-learning';
import { getTeacher } from '@/lib/api/teachers';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.curriculum');
  return { title: t('tabAssessments') };
}

const VIEWS = ['submitted', 'draft', 'all'] as const;
const VIEW_STATUS: Record<(typeof VIEWS)[number], AssessmentStatus | undefined> = {
  submitted: 'SUBMITTED',
  draft: 'DRAFT',
  all: undefined,
};

/** Ustads' class assessments (PRD §14), for supervisors to review and annotate. */
async function Assessments({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('assessments.review')) return <Forbidden title={tAdmin('curriculum')} />;
  const t = await getTranslations('adminTrust.assessments');
  const tCurriculum = await getTranslations('adminTrust.curriculum');
  const tCommon = await getTranslations('adminTrust.common');
  const tResult = await getTranslations('adminTrust.enums.assessmentResult');
  const tType = await getTranslations('adminTrust.enums.lessonType');
  const format = await getFormatter();

  const params = await searchParams;
  const view = VIEWS.find((value) => value === one(params.view)) ?? 'submitted';
  const teacherId = uuidParam(params.teacherId);
  const studentId = uuidParam(params.studentId);
  const cursor = uuidParam(params.cursor);
  const page = await listAdminAssessments({
    status: VIEW_STATUS[view],
    teacherId,
    studentId,
    cursor,
    limit: 25,
  });
  const base = '/admin/curriculum/assessments';
  const keep = compact({ view, teacherId, studentId });
  const names = new Map(
    await Promise.all(
      [...new Set(page.items.map((item) => item.teacherId))].map(
        async (id) =>
          [
            id,
            await getTeacher(id)
              .then((teacher) => teacher.displayName)
              .catch(() => null),
          ] as const,
      ),
    ),
  );

  const chips: Chip[] = VIEWS.map((value) => ({
    key: value,
    label: t(`view.${value}`),
    href: { pathname: base, query: compact({ teacherId, studentId, view: value }) },
    current: value === view,
  }));

  return (
    <>
      <PageHeader eyebrow={tAdmin('curriculum')} title={tCurriculum('tabAssessments')} />
      <LearningNav current="assessments" curricula={viewer.can('curriculum.manage')} assessments />
      <FilterChips label={t('views')} chips={chips} />
      {(teacherId || studentId) && (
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
            <Th>{t('class')}</Th>
            <Th className="hidden md:table-cell">{t('lessonType')}</Th>
            <Th>{t('result')}</Th>
            <Th className="hidden sm:table-cell">{t('mistakes')}</Th>
            <Th className="hidden lg:table-cell">{t('status')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((item) => {
              const name = names.get(item.teacherId);
              const total =
                item.recitationMistakes +
                item.tajweedMistakes +
                item.hesitations +
                item.teacherPrompts;
              return (
                <tr key={item.id} className="relative transition-colors hover:bg-paper-sunken/40">
                  <td className="px-md py-sm">
                    <RowLink href={`${base}/${item.id}`}>
                      {format.dateTime(new Date(item.submittedAt ?? item.createdAt), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: viewer.me.timezone,
                      })}
                    </RowLink>
                    <span className="block text-body-sm text-ink-3">
                      {name ?? <ShortId id={item.teacherId} />}
                      {item.revision > 1 && <> · {t('revision', { count: item.revision })}</>}
                    </span>
                  </td>
                  <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                    {item.lessonType ? tType(item.lessonType) : '—'}
                  </td>
                  <td className="px-md py-sm">
                    {item.result ? (
                      <TonePill tone={RESULT_TONE[item.result]}>{tResult(item.result)}</TonePill>
                    ) : (
                      <span className="text-ink-3">—</span>
                    )}
                  </td>
                  <td className="hidden px-md py-sm tabular text-ink-2 sm:table-cell">{total}</td>
                  <td className="hidden px-md py-sm lg:table-cell">
                    <AssessmentStatusPill status={item.status} />
                  </td>
                  <RowChevron />
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
      <Pager
        first={cursor ? { pathname: base, query: keep } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: { ...keep, cursor: page.nextCursor } }
            : undefined
        }
        firstLabel={tCommon('first')}
        nextLabel={tCommon('next')}
      />
    </>
  );
}

export default function AssessmentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Assessments searchParams={searchParams} />
    </Suspense>
  );
}
