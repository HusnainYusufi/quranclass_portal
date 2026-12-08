import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Fact } from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { HifzScheduleDialog } from '@/components/lms/admin/hifz-actions';
import { CertificateRequest } from '@/components/lms/certificate-request';
import { RevisionList } from '@/components/lms/insights';
import {
  CurriculumProgressList,
  HifzExamList,
  LearnerReport,
} from '@/components/lms/learner-report';
import { PlacementForm } from '@/components/lms/placement-form';
import { optional } from '@/components/teaching/load';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listSurahs } from '@/lib/api/classes';
import {
  getCurriculumProgress,
  getRevision,
  getStudentOverview,
  listExaminers,
  listPlacements,
  listStudentHifzExams,
} from '@/lib/api/lms';
import { getProgress, listStudentCertificates } from '@/lib/api/progress';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.admin.report');
  return { title: t('metaTitle') };
}

/**
 * A learner's progress report for the academic team (PRD §14–§16, §18):
 * attendance, mistakes, skills, milestones, revision, programs, placement,
 * Hifz exams and certificates. `id` is the learner profile id.
 */
async function Report({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  const canHifz = viewer.can('assessments.review') || viewer.can('certificates.approve');
  if (!viewer.can('students.read') && !canHifz) return <Forbidden title={tAdmin('students')} />;
  const t = await getTranslations('lms.admin.report');
  const tEnums = await getTranslations('enums');
  const tCert = await getTranslations('lms.certificateKind');
  const tCertStatus = await getTranslations('lms.admin.report.certificateStatus');
  const format = await getFormatter();
  const zone = viewer.me.timezone;

  const overview = await optional(() => getStudentOverview(id, zone));
  if (!overview) {
    return <Notice as="h1" tone="problem" title={t('loadError')} />;
  }
  const [progress, revision, programs, placements, exams, certificates, surahList, examiners] =
    await Promise.all([
      optional(() => getProgress(id)),
      optional(() => getRevision(id, zone)),
      optional(() => getCurriculumProgress(id)),
      optional(() => listPlacements(id)),
      optional(() => listStudentHifzExams(id)),
      optional(() => listStudentCertificates(id, { limit: 50 })),
      optional(() => listSurahs()),
      canHifz ? optional(() => listExaminers()) : null,
    ]);
  const surahs = (surahList ?? []).map(({ number, transliteration, ayahCount }) => ({
    number,
    transliteration,
    ayahCount,
  }));
  const surahNames = Object.fromEntries(surahs.map((s) => [s.number, s.transliteration]));
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone: zone });
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: zone });
  const a = overview.attendance;

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={overview.student?.name ?? t('unnamed')}
        actions={
          <>
            <ButtonLink
              href={{
                pathname: '/admin/curriculum/assessments',
                query: { studentId: id, view: 'all' },
              }}
              variant="ghost"
            >
              {t('assessments')}
            </ButtonLink>
            {viewer.can('certificates.approve') && (
              <ButtonLink
                href={{ pathname: '/admin/certificates', query: { studentId: id, view: 'all' } }}
                variant="ghost"
              >
                {t('certificatesLink')}
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-lg">
          {progress && (
            <section aria-labelledby="report-insights" className="space-y-sm">
              <h2 id="report-insights" className="headline text-h3">
                {t('insightsTitle')}
              </h2>
              <LearnerReport
                insights={progress}
                surahNames={surahNames}
                timeZone={zone}
                revision={revision?.tracks ?? []}
              />
            </section>
          )}
          <div className="grid gap-md xl:grid-cols-2 xl:items-start">
            <section
              aria-labelledby="report-programs"
              className="rounded-2xl border border-rule bg-paper-raised p-md"
            >
              <h2 id="report-programs" className="mb-sm headline text-h3">
                {t('programsTitle')}
              </h2>
              <CurriculumProgressList items={programs?.items ?? []} />
            </section>
            <section
              aria-labelledby="report-revision"
              className="rounded-2xl border border-rule bg-paper-raised p-md"
            >
              <h2 id="report-revision" className="mb-sm headline text-h3">
                {t('revisionTitle')}
              </h2>
              <RevisionList tracks={revision?.tracks ?? []} />
            </section>
          </div>
          {viewer.can('assessments.review') && (
            <PlacementForm
              studentId={id}
              placements={placements?.items ?? []}
              surahs={surahs}
              initial={
                overview.student
                  ? {
                      specialization: overview.student.learningObjective,
                      level: overview.student.currentLevel,
                    }
                  : null
              }
            />
          )}
          <section
            aria-labelledby="report-hifz"
            className="rounded-2xl border border-rule bg-paper-raised p-md"
          >
            <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
              <h2 id="report-hifz" className="headline text-h3">
                {t('hifzTitle')}
              </h2>
              <div className="flex flex-wrap gap-xs">
                {canHifz && (
                  <HifzScheduleDialog studentId={id} examiners={examiners?.items ?? []} />
                )}
                <CertificateRequest studentId={id} exams={exams?.items ?? []} />
              </div>
            </div>
            <HifzExamList
              exams={exams?.items ?? []}
              timeZone={zone}
              linkFor={
                canHifz
                  ? (exam) => (
                      <Link
                        href={`/admin/curriculum/hifz-exams/${exam.id}`}
                        className="text-body-sm text-green underline-offset-4 hover:underline"
                      >
                        {t('openExam')}
                      </Link>
                    )
                  : undefined
              }
            />
          </section>
          <section
            aria-labelledby="report-certificates"
            className="rounded-2xl border border-rule bg-paper-raised p-md"
          >
            <h2 id="report-certificates" className="mb-sm headline text-h3">
              {t('certificatesTitle')}
            </h2>
            {(certificates?.items ?? []).length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('certificatesEmpty')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {certificates?.items.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-wrap justify-between gap-sm py-xs text-body-sm"
                  >
                    <span className="min-w-0">
                      <span dir="auto" className="block text-ink-1">
                        {c.title}
                      </span>
                      <span className="block text-ink-3">
                        {tCert.has(c.kind) ? tCert(c.kind) : c.kind} ·{' '}
                        {day(c.issuedAt ?? c.createdAt)}
                      </span>
                    </span>
                    <span className="text-ink-2">{tCertStatus(c.status)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="space-y-md">
          <dl className="rounded-xl border border-rule bg-paper-raised px-md py-xs">
            {overview.student && (
              <Fact term={t('program')}>
                {tEnums(`specialization.${overview.student.learningObjective}`)} ·{' '}
                {tEnums(`level.${overview.student.currentLevel}`)}
              </Fact>
            )}
            <Fact term={t('attendance')}>
              {a.attendanceRateBp === null
                ? '—'
                : format.number(a.attendanceRateBp / 10000, {
                    style: 'percent',
                    maximumFractionDigits: 0,
                  })}{' '}
              · {t('attended', { count: a.attended })}
            </Fact>
            <Fact term={t('streak')}>
              {t('streakValue', { current: a.currentStreak, longest: a.longestStreak })}
            </Fact>
            <Fact term={t('nextClass')}>
              {overview.nextClass ? when(overview.nextClass.startsAt) : '—'}
            </Fact>
            <Fact term={t('revisionDue')}>
              {t('revisionDueValue', {
                overdue: overview.revision.overdue,
                today: overview.revision.dueToday,
              })}
            </Fact>
            <Fact term={t('openHomework')}>{overview.openHomework}</Fact>
            <Fact term={t('lastAssessment')}>
              {overview.lastAssessment?.submittedAt
                ? day(overview.lastAssessment.submittedAt)
                : '—'}
            </Fact>
          </dl>
        </aside>
      </div>
    </>
  );
}

export default function LearnerReportPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-lg">
          <Skeleton className="block h-10 w-72" />
          <Skeleton className="block h-96 w-full rounded-xl" />
        </div>
      }
    >
      <Report params={params} />
    </Suspense>
  );
}
