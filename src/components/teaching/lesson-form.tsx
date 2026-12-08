'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { setClassLessonAction } from '@/app/[locale]/app/ustad/learning-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import {
  LessonFields,
  lessonFieldsFrom,
  lessonFieldsPayload,
  type LessonFieldsState,
} from '@/components/lms/lesson-fields';
import { Button } from '@/components/ui/button';
import type { Assignment, ClassLesson, Surah } from '@/lib/api/classes';

export type SurahOption = Pick<Surah, 'number' | 'transliteration' | 'nameEnglish' | 'ayahCount'>;

/**
 * Sets the lesson both participants see in the classroom reader
 * (PUT /classes/:id/lesson): an optional lesson from a published program,
 * the type, and its detail: ayah range, Qaida lesson and page, or Tajweed
 * topic, plus page, revision and instructions.
 */
export function LessonForm({
  sessionId,
  initial,
  surahs,
  onSaved,
  onCancel,
}: {
  sessionId: string;
  initial: Assignment | null;
  surahs: SurahOption[];
  onSaved?: (lesson: ClassLesson) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations('teaching.lessonForm');
  const tFields = useTranslations('lms.lessonFields');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [fieldError, setFieldError] = useState<string>();
  const [form, setForm] = useState<LessonFieldsState>(() => lessonFieldsFrom(initial));

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(undefined);
    const built = lessonFieldsPayload(form, surahs, tFields);
    if (!built.ok) {
      setFieldError(built.error);
      return;
    }
    startTransition(async () => {
      const result = await setClassLessonAction({ sessionId, ...built.body });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('saved'));
      onSaved?.(result.data);
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-md">
      <LessonFields
        form={form}
        onChange={(next) => {
          setForm(next);
          setFieldError(undefined);
        }}
        surahs={surahs}
        error={fieldError}
      />
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-sm">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            {tCommon('cancel')}
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? t('saving') : t('save')}
        </Button>
      </div>
    </form>
  );
}
