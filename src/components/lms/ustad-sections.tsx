import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { optional } from '@/components/teaching/load';
import { Skeleton } from '@/components/ui/skeleton';
import { listSurahs } from '@/lib/api/classes';
import {
  getCurriculumProgress,
  getRevision,
  getStudentOverview,
  listLearnerAssignments,
  listPlacements,
  listStudentHifzExams,
} from '@/lib/api/lms';
import type { ProgressInsights } from '@/lib/api/lms-shared';
import { CertificateRequest } from './certificate-request';
import { HomeworkManager } from './homework-manager';
import { CurriculumProgressList, HifzExamList, LearnerReport } from './learner-report';
import { PlacementForm } from './placement-form';
import { RevisionManager } from './revision-manager';

/** Today in a time zone, `YYYY-MM-DD`. */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}

/**
 * The Ustad's teaching tools for one learner (PRD §13–§15): progress report,
 * standalone homework, revision schedule, program progress, placement, Hifz
 * exams and certificate requests. Loads its own data.
 */
async function Sections({
  studentId,
  insights,
  timeZone,
}: {
  studentId: string;
  insights: Partial<ProgressInsights>;
  timeZone: string;
}) {
  const t = await getTranslations('lms.ustadStudent');
  const [overview, revision, homework, programs, placements, exams, surahList] = await Promise.all([
    optional(() => getStudentOverview(studentId, timeZone)),
    optional(() => getRevision(studentId, timeZone)),
    optional(() =>
      listLearnerAssignments(studentId, { kind: 'homework', status: 'ASSIGNED', limit: 50 }),
    ),
    optional(() => getCurriculumProgress(studentId)),
    optional(() => listPlacements(studentId)),
    optional(() => listStudentHifzExams(studentId)),
    optional(() => listSurahs()),
  ]);
  const surahs = (surahList ?? []).map(({ number, transliteration, nameEnglish, ayahCount }) => ({
    number,
    transliteration,
    nameEnglish,
    ayahCount,
  }));
  const surahNames = Object.fromEntries(surahs.map((s) => [s.number, s.transliteration]));
  const today = revision?.today ?? todayIn(timeZone);

  return (
    <div className="mt-lg space-y-lg">
      <section aria-labelledby="report-title" className="space-y-sm">
        <h2 id="report-title" className="headline text-h3">
          {t('reportTitle')}
        </h2>
        <LearnerReport insights={insights} surahNames={surahNames} timeZone={timeZone} />
      </section>

      <div className="grid gap-lg xl:grid-cols-2 xl:items-start">
        <HomeworkManager
          studentId={studentId}
          items={homework?.items ?? []}
          surahs={surahs}
          today={today}
        />
        <RevisionManager
          studentId={studentId}
          tracks={revision?.tracks ?? []}
          surahs={surahs}
          today={today}
        />
      </div>

      <div className="grid gap-lg xl:grid-cols-2 xl:items-start">
        <section
          aria-labelledby="programs-title"
          className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
        >
          <h2 id="programs-title" className="mb-sm headline text-h3">
            {t('programsTitle')}
          </h2>
          <CurriculumProgressList items={programs?.items ?? []} />
        </section>
        <PlacementForm
          studentId={studentId}
          placements={placements?.items ?? []}
          surahs={surahs}
          initial={
            overview?.student
              ? {
                  specialization: overview.student.learningObjective,
                  level: overview.student.currentLevel,
                }
              : null
          }
        />
      </div>

      <section
        aria-labelledby="hifz-title"
        className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
      >
        <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
          <h2 id="hifz-title" className="headline text-h3">
            {t('hifzTitle')}
          </h2>
          <CertificateRequest studentId={studentId} exams={exams?.items ?? []} />
        </div>
        <p className="mb-sm text-body-sm text-ink-3">{t('hifzBody')}</p>
        <HifzExamList exams={exams?.items ?? []} timeZone={timeZone} />
      </section>
    </div>
  );
}

function SectionsSkeleton() {
  return (
    <div aria-hidden="true" className="mt-lg grid gap-lg xl:grid-cols-2">
      <Skeleton className="block h-56 rounded-2xl" />
      <Skeleton className="block h-56 rounded-2xl" />
      <Skeleton className="block h-72 rounded-2xl" />
      <Skeleton className="block h-72 rounded-2xl" />
    </div>
  );
}

export function UstadLearnerSections(props: {
  studentId: string;
  insights: Partial<ProgressInsights>;
  timeZone: string;
}) {
  return (
    <Suspense fallback={<SectionsSkeleton />}>
      <Sections {...props} />
    </Suspense>
  );
}
