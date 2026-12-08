import type { Metadata } from 'next';
import { ArrowLeftIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { EmptyNote } from '@/components/teaching/filters';
import { optional } from '@/components/teaching/load';
import { UstadLearnerSections } from '@/components/lms/ustad-sections';
import { Link } from '@/i18n/navigation';
import { ApiProblemError, isNotFound } from '@/lib/api/errors';
import {
  getStudentProgress,
  listStudentAssignments,
  type StudentProgress,
} from '@/lib/api/teaching';
import { listTaughtLearners } from '@/lib/api/ustad-lifecycle';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../../area-skeleton';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AVERAGES = ['fluency', 'pronunciation', 'memorizationAccuracy', 'preparation'] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.student');
  return { title: t('metaTitle'), robots: { index: false } };
}

/** Null when the Ustad no longer teaches the learner and the access window has passed. */
async function loadProgress(id: string): Promise<StudentProgress | null> {
  try {
    return await getStudentProgress(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    if (error instanceof ApiProblemError && error.status === 403) return null;
    throw error;
  }
}

/** One student's progress (PRD §10): totals, ratings, surahs and recent assessments. */
async function Student({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.student');
  const tResult = await getTranslations('classEnums.assessmentResult');
  const tLesson = await getTranslations('classEnums.lessonType');
  const tRating = await getTranslations('teaching.assessment.ratings');
  const tSpec = await getTranslations('enums.specialization');
  const format = await getFormatter();
  const tScheduling = await getTranslations('scheduling.ustadBooking');
  const [progress, students, assignments] = await Promise.all([
    loadProgress(id),
    optional(() => listTaughtLearners()),
    optional(() => listStudentAssignments(id, { limit: 10 })),
  ]);
  const learner = students?.find((s) => s.studentId === id);
  if (!progress) {
    const tLearner = await getTranslations('lifecycle.learners');
    return (
      <>
        <ButtonLink href="/app/ustad/students" variant="ghost" size="sm" className="-ms-3 mb-sm">
          <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
          {t('back')}
        </ButtonLink>
        <EmptyNote title={tLearner('accessEndedTitle')}>{tLearner('accessEndedBody')}</EmptyNote>
      </>
    );
  }
  const n = (value: number, digits = 0) => format.number(value, { maximumFractionDigits: digits });

  const totals = [
    { key: 'memorization', data: progress.memorization },
    { key: 'revision', data: progress.revision },
    { key: 'nazra', data: progress.nazra },
  ] as const;
  const surahs = progress.surahs.filter((s) => s.memorized + s.revised + s.read > 0);

  return (
    <>
      <ButtonLink href="/app/ustad/students" variant="ghost" size="sm" className="-ms-3 mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
        {t('back')}
      </ButtonLink>
      <header className="mb-xl space-y-xs">
        <p className="label-caps text-gold-ink">
          {learner?.learningObjective ? tSpec(learner.learningObjective) : t('eyebrow')}
        </p>
        <h1 className="headline text-h2" dir="auto">
          {learner?.fullName ?? t('eyebrow')}
        </h1>
        <p className="text-body text-ink-2">
          {t('assessed', { count: progress.assessmentsSubmitted })}
        </p>
        {learner?.nextClass && (
          <ButtonLink
            href={`/app/ustad/bookings/${learner.nextClass.bookingId}`}
            variant="outline"
            size="sm"
          >
            {tScheduling('openBooking')}
          </ButtonLink>
        )}
      </header>

      <section aria-labelledby="totals-title" className="mb-lg">
        <h2 id="totals-title" className="sr-only">
          {t('totals')}
        </h2>
        <dl className="grid gap-md sm:grid-cols-3">
          {totals.map(({ key, data }) => (
            <div key={key} className="rounded-2xl border border-rule bg-paper-raised p-md">
              <dt className="text-label text-ink-3">{t(`kinds.${key}`)}</dt>
              <dd className="mt-1 space-y-1">
                <p className="tabular text-h2 font-semibold text-ink-1">
                  {t('ayahs', { count: data.ayahs, value: n(data.ayahs) })}
                </p>
                <p className="text-body-sm text-ink-2">
                  {t('juzEquivalent', { value: n(data.juzEquivalent, 1) })} ·{' '}
                  {t('surahsComplete', { count: data.surahsComplete })}
                </p>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-paper-sunken"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-green"
                    style={{ width: `${Math.min(100, data.percent)}%` }}
                  />
                </div>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-lg xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] xl:items-start">
        <div className="space-y-lg">
          <section
            aria-labelledby="surahs-title"
            className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
          >
            <h2 id="surahs-title" className="mb-sm headline text-h3">
              {t('surahs')}
            </h2>
            {surahs.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noSurahs')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {surahs.map((s) => {
                  const done = Math.max(s.memorized, s.read);
                  return (
                    <li
                      key={s.surah}
                      className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-sm py-xs"
                    >
                      <span className="tabular text-label text-ink-3">{s.surah}</span>
                      <div className="min-w-0">
                        <p className="flex items-baseline gap-xs truncate text-body-sm text-ink-1">
                          {s.transliteration}
                          <span lang="ar" dir="rtl" className="font-quran text-body text-ink-2">
                            {s.nameArabic}
                          </span>
                        </p>
                        <div
                          className="mt-1 h-1 overflow-hidden rounded-full bg-paper-sunken"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-green"
                            style={{ width: `${Math.round((done / s.ayahCount) * 100)}%` }}
                          />
                        </div>
                      </div>
                      <span className="tabular text-label text-ink-2">
                        {t('ofAyahs', { done, total: s.ayahCount })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-lg">
          <section
            aria-labelledby="averages-title"
            className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
          >
            <h2 id="averages-title" className="mb-sm headline text-h3">
              {t('averages')}
            </h2>
            <dl className="divide-y divide-rule text-body-sm">
              {AVERAGES.map((key) => (
                <div key={key} className="flex justify-between gap-sm py-xs">
                  <dt className="text-ink-2">{tRating(key)}</dt>
                  <dd className="tabular text-ink-1">
                    {progress.averages[key] === null
                      ? '—'
                      : t('outOfFive', { value: n(progress.averages[key] ?? 0, 1) })}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section
            aria-labelledby="recent-title"
            className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
          >
            <h2 id="recent-title" className="mb-sm headline text-h3">
              {t('recent')}
            </h2>
            {progress.recentAssessments.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noAssessments')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {progress.recentAssessments.map((a) => (
                  <li key={a.id} className="py-xs text-body-sm">
                    <Link
                      href={`/app/ustad/classes/${a.sessionId}#assessment`}
                      className="flex flex-wrap items-baseline justify-between gap-x-sm underline-offset-4 hover:underline"
                    >
                      <span className="font-medium text-ink-1">
                        {a.result ? tResult(a.result) : t('draft')}
                        {a.lessonType && (
                          <span className="font-normal text-ink-2"> · {tLesson(a.lessonType)}</span>
                        )}
                      </span>
                      {a.submittedAt && (
                        <span className="text-label text-ink-3">
                          {format.dateTime(new Date(a.submittedAt), {
                            dateStyle: 'medium',
                            timeZone: viewer.me.timezone,
                          })}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {assignments && assignments.items.length > 0 && (
            <section
              aria-labelledby="assigned-title"
              className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
            >
              <h2 id="assigned-title" className="mb-sm headline text-h3">
                {t('assignments')}
              </h2>
              <ul className="divide-y divide-rule text-body-sm">
                {assignments.items.map((a) => (
                  <li key={a.id} className="py-xs">
                    <p className="font-medium text-ink-1">{tLesson(a.lessonType)}</p>
                    <p className="text-ink-2">
                      {a.surahName && a.fromAyah && a.toAyah
                        ? t('range', { surah: a.surahName, from: a.fromAyah, to: a.toAyah })
                        : a.page
                          ? t('page', { page: a.page })
                          : (a.lessonTitle ?? '—')}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      <UstadLearnerSections studentId={id} insights={progress} timeZone={viewer.me.timezone} />
      {progress.assessmentsSubmitted === 0 && surahs.length === 0 && (
        <div className="mt-lg">
          <EmptyNote title={t('emptyTitle')}>{t('emptyBody')}</EmptyNote>
        </div>
      )}
    </>
  );
}

export default function StudentPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <Student params={params} />
    </Suspense>
  );
}
