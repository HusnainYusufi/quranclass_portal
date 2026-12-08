import { NotebookPenIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { Section } from '@/components/learner/page-states';
import { Skeleton } from '@/components/ui/skeleton';
import { getAssessment, listSurahs, type Assessment } from '@/lib/api/classes';
import { isNotFound } from '@/lib/api/errors';
import { cn } from '@/lib/utils';

const RATINGS = ['fluency', 'pronunciation', 'memorizationAccuracy', 'preparation'] as const;
const COUNTERS = [
  'recitationMistakes',
  'tajweedMistakes',
  'hesitations',
  'teacherPrompts',
] as const;

async function load(sessionId: string): Promise<Assessment | null | 'error'> {
  try {
    return await getAssessment(sessionId);
  } catch (error) {
    unstable_rethrow(error);
    return isNotFound(error) ? null : 'error';
  }
}

/**
 * The submitted assessment of one class, as the learner and parent see it
 * (PRD §14): result, what was covered, ratings, mistake counts, ayah-level
 * mistakes, homework and the next lesson. Private supervisor notes never
 * reach this view.
 */
async function Detail({ sessionId, timeZone }: { sessionId: string; timeZone: string }) {
  const t = await getTranslations('lms.classAssessment');
  const tResult = await getTranslations('classEnums.assessmentResult');
  const tType = await getTranslations('classEnums.lessonType');
  const tRating = await getTranslations('teaching.assessment.ratings');
  const tCounter = await getTranslations('classroom.tally.counters');
  const tKind = await getTranslations('lms.mistakeKind');
  const tTopic = await getTranslations('lms.topics');
  const format = await getFormatter();
  const [assessment, surahs] = await Promise.all([load(sessionId), listSurahs().catch(() => [])]);
  if (assessment === 'error') return null;
  if (!assessment || assessment.status !== 'SUBMITTED') {
    return (
      <Section title={t('title')}>
        <p className="flex gap-xs text-body-sm text-ink-3">
          <NotebookPenIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t('pending')}
        </p>
      </Section>
    );
  }
  const name = (n: number) => surahs.find((s) => s.number === n)?.transliteration ?? String(n);
  const covered =
    assessment.lessonType === 'QAIDA_LESSON'
      ? [
          assessment.qaidaLesson ? t('qaidaLesson', { n: assessment.qaidaLesson }) : null,
          assessment.qaidaPage ? t('qaidaPage', { n: assessment.qaidaPage }) : null,
          assessment.exercise,
        ]
      : [
          assessment.tajweedTopic && tTopic.has(assessment.tajweedTopic as never)
            ? tTopic(assessment.tajweedTopic as never)
            : null,
          assessment.completedSurah && assessment.completedFromAyah && assessment.completedToAyah
            ? t('range', {
                surah: name(assessment.completedSurah),
                from: assessment.completedFromAyah,
                to: assessment.completedToAyah,
              })
            : null,
        ];
  const coveredText = covered.filter(Boolean).join(' · ');

  return (
    <Section
      id="assessment"
      title={t('title')}
      action={
        assessment.result ? (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-label',
              assessment.result === 'PASSED'
                ? 'bg-green-tint text-green'
                : 'bg-gold-tint text-gold-ink',
            )}
          >
            {tResult(assessment.result)}
          </span>
        ) : null
      }
    >
      <div className="space-y-md text-body-sm">
        <p className="text-ink-2">
          {assessment.lessonType && (
            <span className="text-ink-1">{tType(assessment.lessonType)}</span>
          )}
          {coveredText && <span dir="auto"> · {coveredText}</span>}
        </p>
        {assessment.submittedAt && (
          <p className="text-ink-3">
            {t('submitted', {
              when: format.dateTime(new Date(assessment.submittedAt), {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone,
              }),
            })}
            {assessment.revision > 0 && ` · ${t('corrected', { count: assessment.revision })}`}
          </p>
        )}
        <dl className="grid grid-cols-2 gap-sm sm:grid-cols-4">
          {RATINGS.map((key) => (
            <div key={key}>
              <dt className="text-ink-3">{tRating(key)}</dt>
              <dd className="tabular text-ink-1">
                {assessment[key] === null ? '–' : t('outOfFive', { value: assessment[key] ?? 0 })}
              </dd>
            </div>
          ))}
          {COUNTERS.map((key) => (
            <div key={key}>
              <dt className="text-ink-3">{tCounter(key)}</dt>
              <dd className="tabular text-ink-1">{assessment[key]}</dd>
            </div>
          ))}
        </dl>
        {assessment.mistakes.length > 0 && (
          <div>
            <h3 className="mb-xs font-medium text-ink-1">{t('mistakesTitle')}</h3>
            <ul className="flex flex-wrap gap-1.5">
              {assessment.mistakes.map((m, index) => (
                <li
                  key={`${m.surahNumber}-${m.ayahNumber}-${index}`}
                  className="rounded-full bg-paper-sunken px-2.5 py-1 text-label text-ink-2"
                  title={m.note ?? undefined}
                >
                  {t('mistake', {
                    surah: name(m.surahNumber),
                    ayah: m.ayahNumber,
                    kind: tKind(m.kind),
                  })}
                </li>
              ))}
            </ul>
          </div>
        )}
        {assessment.homework && (
          <p className="text-ink-2" dir="auto">
            <span className="text-ink-3">{t('homework')}: </span>
            {assessment.homework}
          </p>
        )}
        {assessment.nextLesson && (
          <p className="text-ink-2" dir="auto">
            <span className="text-ink-3">{t('nextLesson')}: </span>
            {assessment.nextLesson}
          </p>
        )}
        {assessment.notes && (
          <p className="text-ink-2" dir="auto">
            <span className="text-ink-3">{t('notes')}: </span>
            {assessment.notes}
          </p>
        )}
      </div>
    </Section>
  );
}

export function ClassAssessment(props: { sessionId: string; timeZone: string }) {
  return (
    <Suspense fallback={<Skeleton aria-hidden="true" className="block h-48 rounded-xl" />}>
      <Detail {...props} />
    </Suspense>
  );
}
