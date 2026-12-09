'use client';

import { BookOpenTextIcon, PencilLineIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { AssessmentBrief, ClassLesson } from '@/lib/api/classes';
import { cn } from '@/lib/utils';

/** Where the assigned range sits within the surah: a quiet ruler, not text. */
function RangeRuler({
  from,
  to,
  total,
  label,
  current,
}: {
  from: number;
  to: number;
  total: number;
  label: string;
  /** The ayah being read now: a gilt marker on the ruler. */
  current?: number | null;
}) {
  const start = ((from - 1) / total) * 100;
  const width = Math.max(1.5, ((to - from + 1) / total) * 100);
  const marker = current ? ((current - 0.5) / total) * 100 : null;
  return (
    <div role="img" aria-label={label} className="space-y-1">
      <div className="relative h-2 rounded-full bg-paper-sunken">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 rounded-full bg-green"
          style={{ insetInlineStart: `${start}%`, width: `${width}%` }}
        />
        {marker !== null && (
          <span
            aria-hidden="true"
            className="absolute top-1/2 size-3 -translate-y-1/2 rotate-45 bg-gold ring-2 ring-paper-raised transition-[inset-inline-start] duration-[250ms] motion-reduce:transition-none ltr:-translate-x-1/2 rtl:translate-x-1/2"
            style={{ insetInlineStart: `${Math.min(100, Math.max(0, marker))}%` }}
          />
        )}
      </div>
      <div aria-hidden="true" className="flex justify-between tabular text-label text-ink-3">
        <span>1</span>
        <span>{total}</span>
      </div>
    </div>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="label-caps text-ink-3">{term}</dt>
      <dd className="text-body text-ink-1">{children}</dd>
    </div>
  );
}

function RecentAssessment({ item }: { item: AssessmentBrief }) {
  const t = useTranslations('classroom.reader');
  const tResult = useTranslations('classEnums.assessmentResult');
  const tLesson = useTranslations('classEnums.lessonType');
  const format = useFormatter();
  return (
    <li className="space-y-1.5 border-t border-rule py-sm first:border-t-0 first:pt-0">
      <p className="flex flex-wrap items-center gap-x-sm gap-y-1 text-body-sm">
        {item.result && (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-label',
              item.result === 'PASSED' ? 'bg-green-tint text-green' : 'bg-gold-tint text-gold-ink',
            )}
          >
            {tResult(item.result)}
          </span>
        )}
        {item.lessonType && <span className="text-ink-2">{tLesson(item.lessonType)}</span>}
        {item.submittedAt && (
          <span className="text-ink-3">
            {format.dateTime(new Date(item.submittedAt), { dateStyle: 'medium' })}
          </span>
        )}
      </p>
      {item.homework && (
        <p className="text-body-sm text-ink-2">
          <span className="font-medium text-ink-1">{t('homework')}: </span>
          <span dir="auto">{item.homework}</span>
        </p>
      )}
      {item.nextLesson && (
        <p className="text-body-sm text-ink-2">
          <span className="font-medium text-ink-1">{t('nextLesson')}: </span>
          <span dir="auto">{item.nextLesson}</span>
        </p>
      )}
    </li>
  );
}

/**
 * The reader: the assigned lesson as a reference to open in one's own
 * Mushaf (surah, ayah range, juz, page). No Quranic text is rendered or
 * stored here; the Surah's Arabic name comes from the API's reference data
 * and is set in the Quran font (docs/DESIGN.md, "Quranic text").
 */
export function Reader({
  lesson,
  canEdit,
  onEdit,
  currentAyah,
  position,
}: {
  lesson: ClassLesson | null;
  canEdit: boolean;
  onEdit?: () => void;
  /** The ayah the Ustad is on, when it is in the lesson's surah. */
  currentAyah?: number | null;
  /** The shared reading position, below the lesson. */
  position?: ReactNode;
}) {
  const t = useTranslations('classroom.reader');
  const tLesson = useTranslations('classEnums.lessonType');
  const format = useFormatter();
  const assignment = lesson?.assignment ?? null;
  const surah = lesson?.surah ?? null;
  const n = (value: number) => format.number(value);

  return (
    <div className="space-y-md p-md sm:p-lg">
      <header className="flex items-start justify-between gap-sm">
        <div className="space-y-0.5">
          <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
          <h2 className="headline text-h3">
            {assignment ? tLesson(assignment.lessonType) : t('noLessonTitle')}
          </h2>
          {assignment?.lessonTitle && (
            <p dir="auto" className="text-body-sm text-ink-2">
              {assignment.lessonTitle}
            </p>
          )}
        </div>
        {canEdit && onEdit && (
          <Button variant="outline" size="sm" onClick={onEdit}>
            <PencilLineIcon aria-hidden="true" />
            {assignment ? t('editLesson') : t('setLesson')}
          </Button>
        )}
      </header>

      {!assignment && (
        <p className="flex gap-sm rounded-xl border border-rule bg-paper-raised p-md text-body-sm text-ink-2">
          <span aria-hidden="true" className="mt-2 block size-1.5 shrink-0 rotate-45 bg-gold" />
          {canEdit ? t('noLessonUstad') : t('noLessonLearner')}
        </p>
      )}

      {assignment && (
        <article className="frame space-y-md rounded-2xl bg-paper-raised p-md sm:p-lg">
          {surah && assignment.fromAyah !== null && assignment.toAyah !== null ? (
            <>
              <div className="flex items-end justify-between gap-md">
                <div className="min-w-0 space-y-0.5">
                  <p className="tabular text-label text-ink-3">
                    {t('surahNumber', { number: surah.number })}
                  </p>
                  <p className="headline text-h2">{surah.transliteration}</p>
                  <p className="text-body-sm text-ink-2">{surah.nameEnglish}</p>
                </div>
                <p
                  data-quran
                  dir="rtl"
                  lang="ar"
                  className="shrink-0 font-quran text-[clamp(1.75rem,3vw,2.5rem)] leading-[2.1] text-green"
                >
                  {surah.nameArabic}
                </p>
              </div>
              <p className="text-body-lg text-ink-1">
                {t('ayahRange', {
                  from: n(assignment.fromAyah),
                  to: n(assignment.toAyah),
                  count: assignment.toAyah - assignment.fromAyah + 1,
                })}
              </p>
              <RangeRuler
                from={assignment.fromAyah}
                to={assignment.toAyah}
                total={surah.ayahCount}
                label={
                  currentAyah
                    ? t('rangeOfAt', {
                        from: assignment.fromAyah,
                        to: assignment.toAyah,
                        total: surah.ayahCount,
                        current: currentAyah,
                      })
                    : t('rangeOf', {
                        from: assignment.fromAyah,
                        to: assignment.toAyah,
                        total: surah.ayahCount,
                      })
                }
                current={currentAyah}
              />
            </>
          ) : null}

          {(assignment.page !== null || assignment.juz !== null) && (
            <div className="flex items-center gap-md rounded-xl bg-green-tint p-sm">
              <BookOpenTextIcon aria-hidden="true" className="size-6 shrink-0 text-green" />
              <p className="text-body text-ink-1">
                {assignment.page !== null
                  ? t('openAtPage', { page: n(assignment.page) })
                  : t('openAtJuz', { juz: n(assignment.juz ?? 0) })}
                {assignment.page !== null && assignment.juz !== null && (
                  <span className="text-ink-2"> · {t('juz', { juz: n(assignment.juz) })}</span>
                )}
              </p>
            </div>
          )}

          <dl className="grid gap-md sm:grid-cols-2">
            {assignment.previousRevision && (
              <Fact term={t('previousRevision')}>
                <span dir="auto">{assignment.previousRevision}</span>
              </Fact>
            )}
            {assignment.instructions && (
              <div className="sm:col-span-2">
                <Fact term={t('instructions')}>
                  <span dir="auto" className="whitespace-pre-line">
                    {assignment.instructions}
                  </span>
                </Fact>
              </div>
            )}
          </dl>
        </article>
      )}

      {position}

      {lesson && lesson.recentAssessments.length > 0 && (
        <section aria-labelledby="recent-title" className="space-y-sm">
          <h3 id="recent-title" className="text-body font-medium text-ink-1">
            {t('recent')}
          </h3>
          <ul className="rounded-xl border border-rule bg-paper-raised p-sm">
            {lesson.recentAssessments.slice(0, 3).map((item) => (
              <RecentAssessment key={item.id} item={item} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
