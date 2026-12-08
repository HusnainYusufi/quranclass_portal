import { BookOpenIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Zoned } from '@/components/learner/zoned-format';
import { Link } from '@/i18n/navigation';
import type { Assignment } from '@/lib/api/classes';
import { cn } from '@/lib/utils';

/**
 * One lesson as a learner reads it: type, program position, what to read
 * (ayah range, Qaida lesson, Tajweed topic, page), the date and the Ustad's
 * instructions. A class lesson links to its class.
 */
export function LessonCard({
  item,
  z,
  emphasis = false,
}: {
  item: Assignment;
  z: Zoned;
  emphasis?: boolean;
}) {
  const t = useTranslations('lms.lessonCard');
  const tType = useTranslations('classEnums.lessonType');
  const tTopic = useTranslations('lms.topics');
  const what = [
    item.surahName && item.fromAyah && item.toAyah
      ? t('range', { surah: item.surahName, from: item.fromAyah, to: item.toAyah })
      : null,
    item.qaidaLesson ? t('qaidaLesson', { n: item.qaidaLesson }) : null,
    item.qaidaPage ? t('qaidaPage', { n: item.qaidaPage }) : null,
    item.tajweedTopic && tTopic.has(item.tajweedTopic as never)
      ? tTopic(item.tajweedTopic as never)
      : null,
    item.juz !== null ? t('juz', { n: item.juz }) : null,
    item.page !== null ? t('page', { n: item.page }) : null,
  ].filter(Boolean);
  const program =
    item.curriculumTitle && item.lessonSequence
      ? t('program', {
          program: item.curriculumTitle,
          n: item.lessonSequence,
          total: item.curriculumLessonCount ?? item.lessonSequence,
        })
      : item.lessonTitle;

  return (
    <article className="flex gap-sm">
      <BookOpenIcon
        aria-hidden="true"
        className={cn('mt-0.5 shrink-0 text-green', emphasis ? 'size-5' : 'size-4')}
      />
      <div className="min-w-0 space-y-0.5 text-body-sm">
        <p className={cn('font-medium text-ink-1', emphasis && 'text-body')}>
          {tType(item.lessonType)}
          <span className="font-normal text-ink-3">
            {' · '}
            {t('forDate', { date: z.calendar(item.assignedFor.slice(0, 10)) })}
          </span>
        </p>
        {program && (
          <p className="text-ink-2" dir="auto">
            {program}
          </p>
        )}
        {what.length > 0 && <p className="text-ink-1">{what.join(' · ')}</p>}
        {item.previousRevision && (
          <p className="text-ink-2" dir="auto">
            <span className="text-ink-3">{t('revise')}: </span>
            {item.previousRevision}
          </p>
        )}
        {item.instructions && (
          <p className="text-ink-3" dir="auto">
            {item.instructions}
          </p>
        )}
        {item.sessionId ? (
          <Link
            href={`/app/classes/${item.sessionId}`}
            className="inline-flex min-h-9 items-center text-green underline decoration-rule-strong underline-offset-4 hover:decoration-green"
          >
            {t('openClass')}
          </Link>
        ) : (
          <p className="text-label text-ink-3">{t('homework')}</p>
        )}
      </div>
    </article>
  );
}
