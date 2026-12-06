'use client';

import { ArrowDownIcon, ArrowUpIcon, BookOpenIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import { removeLessonAction, reorderLessonsAction } from '@/app/[locale]/admin/curriculum/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { Lesson } from '@/lib/api/admin-learning';
import { LessonDialog, type SurahOption } from './lesson-dialog';

/** The lessons in order. While a draft, they can be edited, removed and moved up or down. */
export function LessonList({
  curriculumId,
  lessons,
  surahs,
  editable,
}: {
  curriculumId: string;
  lessons: Lesson[];
  surahs: SurahOption[];
  editable: boolean;
}) {
  const t = useTranslations('adminTrust.curriculum');
  const tType = useTranslations('adminTrust.enums.lessonType');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const [ordered, setOrdered] = useOptimistic(lessons);
  const surahName = (number: number) => {
    const surah = surahs.find((item) => item.number === number);
    return surah ? surah.transliteration : String(number);
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    [next[index], next[target]] = [next[target]!, next[index]!];
    startTransition(async () => {
      setOrdered(next);
      const result = await reorderLessonsAction({
        curriculumId,
        lessonIds: next.map((lesson) => lesson.id),
      });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('reordered'), { id: 'reorder' });
    });
  };

  if (ordered.length === 0) {
    return (
      <div className="flex flex-col items-center gap-sm rounded-xl border border-dashed border-rule px-md py-xl text-center">
        <BookOpenIcon aria-hidden="true" className="size-6 text-ink-3" />
        <p className="text-body-sm text-ink-2">{t(editable ? 'noLessonsDraft' : 'noLessons')}</p>
      </div>
    );
  }

  return (
    <ol className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
      {ordered.map((lesson, index) => (
        <li key={lesson.id} className="flex flex-wrap items-start gap-sm p-md">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper-sunken tabular text-body-sm font-medium text-ink-2">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="flex flex-wrap items-center gap-x-sm font-medium text-ink-1">
              <span dir="auto">{lesson.title}</span>
              <span className="rounded-full border border-rule px-2 py-0.5 text-[0.75rem] font-normal text-ink-2">
                {tType(lesson.lessonType)}
              </span>
            </p>
            {lesson.titleUr && (
              <p dir="rtl" lang="ur" className="text-body-sm text-ink-2">
                {lesson.titleUr}
              </p>
            )}
            {lesson.surahNumber !== null && (
              <p className="text-body-sm text-ink-3">
                {t('rangeLabel', {
                  surah: `${lesson.surahNumber}. ${surahName(lesson.surahNumber)}`,
                  from: lesson.fromAyah ?? 0,
                  to: lesson.toAyah ?? 0,
                })}
              </p>
            )}
            {lesson.objectives && (
              <p dir="auto" className="line-clamp-2 text-body-sm text-ink-2">
                {lesson.objectives}
              </p>
            )}
          </div>
          {editable && (
            <div className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={pending || index === 0}
                onClick={() => move(index, -1)}
                aria-label={t('moveUp', { title: lesson.title })}
              >
                <ArrowUpIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={pending || index === ordered.length - 1}
                onClick={() => move(index, 1)}
                aria-label={t('moveDown', { title: lesson.title })}
              >
                <ArrowDownIcon aria-hidden="true" />
              </Button>
              <LessonDialog curriculumId={curriculumId} lesson={lesson} surahs={surahs} />
              <ActionDialog
                trigger={
                  <>
                    <Trash2Icon aria-hidden="true" />
                    <span className="sr-only">{t('removeLesson', { title: lesson.title })}</span>
                  </>
                }
                triggerVariant="ghost"
                triggerSize="icon"
                title={t('removeTitle')}
                description={t('removeDescription', { title: lesson.title })}
                confirm={t('remove')}
                done={t('removed')}
                destructive
                onConfirm={() => removeLessonAction({ curriculumId, lessonId: lesson.id })}
              />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
