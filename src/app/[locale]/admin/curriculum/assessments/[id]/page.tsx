import type { Metadata } from 'next';
import { ArrowLeftIcon, HistoryIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { RESULT_TONE } from '@/components/admin-trust/curriculum/result-tone';
import { SupervisorNotes } from '@/components/admin-trust/curriculum/supervisor-notes';
import { TrustIntl } from '@/components/admin-trust/intl';
import { Fact, ShortId } from '@/components/admin-trust/listing';
import { AssessmentStatusPill } from '@/components/admin-trust/status';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getAdminSession } from '@/lib/api/admin-classes';
import { getAdminAssessment, listSurahs } from '@/lib/api/admin-learning';
import { isNotFound } from '@/lib/api/errors';
import { getTeacher } from '@/lib/api/teachers';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.curriculum');
  return { title: t('tabAssessments') };
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-rule bg-paper-raised p-sm">
      <dt className="text-body-sm text-ink-3">{label}</dt>
      <dd className={cn('headline tabular text-h3', value > 0 ? 'text-ink-1' : 'text-ink-3')}>
        {value}
      </dd>
    </div>
  );
}

function Rating({ label, value, of }: { label: string; value: number | null; of: string }) {
  return (
    <div className="flex items-center justify-between gap-sm border-b border-rule py-2 last:border-b-0">
      <dt className="text-body-sm text-ink-3">{label}</dt>
      <dd className="flex items-center gap-sm">
        {value === null ? (
          <span className="text-ink-3">—</span>
        ) : (
          <>
            <span aria-hidden="true" className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((step) => (
                <span
                  key={step}
                  className={cn('h-1.5 w-4 rounded-full', step <= value ? 'bg-green' : 'bg-rule')}
                />
              ))}
            </span>
            <span className="tabular text-body-sm text-ink-1">{of}</span>
          </>
        )}
      </dd>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-xs">
      <h2 className="label-caps text-ink-3">{title}</h2>
      {children}
    </section>
  );
}

/** One assessment: scores, mistakes by surah and ayah (never text), and supervisor notes. */
async function AssessmentDetail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('assessments.review')) return <Forbidden title={tAdmin('curriculum')} />;
  const { id } = await params;
  const t = await getTranslations('adminTrust.assessments');
  const tCurriculum = await getTranslations('adminTrust.curriculum');
  const tResult = await getTranslations('adminTrust.enums.assessmentResult');
  const tType = await getTranslations('adminTrust.enums.lessonType');
  const tMistake = await getTranslations('adminTrust.enums.mistakeKind');
  const format = await getFormatter();

  const assessment = await getAdminAssessment(id).catch((error: unknown) => {
    if (isNotFound(error)) notFound();
    throw error;
  });
  const canSessions = viewer.can('bookings.manage');
  const [surahs, session, teacherName] = await Promise.all([
    listSurahs().catch(() => []),
    canSessions ? getAdminSession(assessment.sessionId).catch(() => null) : Promise.resolve(null),
    getTeacher(assessment.teacherId)
      .then((teacher) => teacher.displayName)
      .catch(() => null),
  ]);
  const surahName = (number: number) => {
    const surah = surahs.find((item) => item.number === number);
    return surah ? `${number}. ${surah.transliteration}` : String(number);
  };
  const ustad = session?.teacher.displayName ?? teacherName;
  const learner = session?.student.fullName ?? null;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const of = (value: number) => t('outOf', { value });

  return (
    <TrustIntl sections={['assessments']}>
      <Link
        href="/admin/curriculum/assessments"
        className="mb-sm inline-flex min-h-11 items-center gap-1 text-body-sm text-ink-3 hover:text-ink-1"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToList')}
      </Link>
      <header className="mb-lg space-y-xs">
        <p className="label-caps text-gold-ink">{tCurriculum('tabAssessments')}</p>
        <h1 className="headline text-h2">
          {assessment.lessonType ? tType(assessment.lessonType) : t('assessment')}
          {assessment.completedSurah !== null && (
            <span className="text-ink-3">
              {' · '}
              {t('rangeShort', {
                surah: surahName(assessment.completedSurah),
                from: assessment.completedFromAyah ?? 0,
                to: assessment.completedToAyah ?? 0,
              })}
            </span>
          )}
        </h1>
        <div className="flex flex-wrap items-center gap-xs text-body-sm text-ink-3">
          <AssessmentStatusPill status={assessment.status} />
          {assessment.result && (
            <TonePill tone={RESULT_TONE[assessment.result]}>{tResult(assessment.result)}</TonePill>
          )}
          {assessment.revision > 1 && <span>{t('revision', { count: assessment.revision })}</span>}
          {assessment.submittedAt && (
            <span>{t('submittedAt', { date: when(assessment.submittedAt) })}</span>
          )}
        </div>
      </header>

      <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-lg">
          <Block title={t('counts')}>
            <dl className="grid grid-cols-2 gap-sm sm:grid-cols-4">
              <Counter label={tMistake('RECITATION')} value={assessment.recitationMistakes} />
              <Counter label={tMistake('TAJWEED')} value={assessment.tajweedMistakes} />
              <Counter label={tMistake('HESITATION')} value={assessment.hesitations} />
              <Counter label={tMistake('PROMPT')} value={assessment.teacherPrompts} />
            </dl>
          </Block>
          <Block title={t('ratings')}>
            <dl className="rounded-xl border border-rule bg-paper-raised px-md py-xs">
              <Rating
                label={t('fluency')}
                value={assessment.fluency}
                of={of(assessment.fluency ?? 0)}
              />
              <Rating
                label={t('pronunciation')}
                value={assessment.pronunciation}
                of={of(assessment.pronunciation ?? 0)}
              />
              <Rating
                label={t('memorization')}
                value={assessment.memorizationAccuracy}
                of={of(assessment.memorizationAccuracy ?? 0)}
              />
              <Rating
                label={t('preparation')}
                value={assessment.preparation}
                of={of(assessment.preparation ?? 0)}
              />
            </dl>
          </Block>
          <Block title={t('mistakeLog', { count: assessment.mistakes.length })}>
            {assessment.mistakes.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noMistakes')}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-rule bg-paper-raised">
                <table className="w-full text-body-sm">
                  <caption className="sr-only">
                    {t('mistakeLog', { count: assessment.mistakes.length })}
                  </caption>
                  <thead className="border-b border-rule bg-paper-sunken/50 text-ink-3">
                    <tr>
                      <th scope="col" className="px-md py-sm text-start font-medium">
                        {t('surah')}
                      </th>
                      <th scope="col" className="px-md py-sm text-start font-medium">
                        {t('ayah')}
                      </th>
                      <th scope="col" className="px-md py-sm text-start font-medium">
                        {t('kind')}
                      </th>
                      <th
                        scope="col"
                        className="hidden px-md py-sm text-start font-medium sm:table-cell"
                      >
                        {t('note')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {assessment.mistakes.map((mistake, index) => (
                      <tr key={`${mistake.surahNumber}-${mistake.ayahNumber}-${index}`}>
                        <td className="px-md py-sm text-ink-1">{surahName(mistake.surahNumber)}</td>
                        <td className="px-md py-sm tabular text-ink-2">{mistake.ayahNumber}</td>
                        <td className="px-md py-sm text-ink-2">{tMistake(mistake.kind)}</td>
                        <td dir="auto" className="hidden px-md py-sm text-ink-2 sm:table-cell">
                          {mistake.note ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Block>
          <div className="grid gap-md md:grid-cols-3">
            {(
              [
                ['homework', assessment.homework],
                ['nextLesson', assessment.nextLesson],
                ['ustadNotes', assessment.notes],
              ] as const
            ).map(([key, value]) => (
              <Block key={key} title={t(key)}>
                <p dir="auto" className="text-body-sm whitespace-pre-line text-ink-2">
                  {value ?? '—'}
                </p>
              </Block>
            ))}
          </div>
        </div>

        <aside className="space-y-md">
          <SupervisorNotes
            sessionId={assessment.sessionId}
            initial={assessment.supervisorNotes ?? ''}
          />
          <section className="rounded-xl border border-rule bg-paper-raised p-md">
            <h2 className="mb-xs label-caps text-ink-3">{t('class')}</h2>
            <dl>
              <Fact term={t('ustad')}>{ustad ?? <ShortId id={assessment.teacherId} />}</Fact>
              <Fact term={t('learner')}>{learner ?? <ShortId id={assessment.studentId} />}</Fact>
              {session && <Fact term={t('held')}>{when(session.startsAt)}</Fact>}
            </dl>
            <ul className="mt-xs space-y-1 text-body-sm">
              {canSessions && (
                <li>
                  <Link
                    href={`/admin/monitoring/sessions/${assessment.sessionId}`}
                    className="inline-flex min-h-11 items-center text-green underline-offset-4 hover:underline"
                  >
                    {t('openClass')}
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href={{
                    pathname: '/admin/curriculum/assessments',
                    query: { teacherId: assessment.teacherId, view: 'all' },
                  }}
                  className="inline-flex min-h-11 items-center text-green underline-offset-4 hover:underline"
                >
                  {t('moreFromUstad')}
                </Link>
              </li>
              <li>
                <Link
                  href={{
                    pathname: '/admin/curriculum/assessments',
                    query: { studentId: assessment.studentId, view: 'all' },
                  }}
                  className="inline-flex min-h-11 items-center text-green underline-offset-4 hover:underline"
                >
                  {t('moreForLearner')}
                </Link>
              </li>
              {viewer.can('audit.read') && (
                <li>
                  <Link
                    href={{
                      pathname: '/admin/audit',
                      query: { entityType: 'assessment', entityId: assessment.id },
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                  >
                    <HistoryIcon aria-hidden="true" className="size-4" />
                    {t('history')}
                  </Link>
                </li>
              )}
            </ul>
          </section>
        </aside>
      </div>
    </TrustIntl>
  );
}

export default function AssessmentPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <AssessmentDetail params={params} />
    </Suspense>
  );
}
