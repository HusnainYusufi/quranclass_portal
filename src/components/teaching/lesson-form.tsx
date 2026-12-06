'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { setLessonAction } from '@/app/[locale]/classroom/actions';
import { LESSON_TYPE_VALUES } from '@/components/classroom/schemas';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Assignment, ClassLesson, LessonType, Surah } from '@/lib/api/classes';

export type SurahOption = Pick<Surah, 'number' | 'transliteration' | 'nameEnglish' | 'ayahCount'>;

const toInt = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
};

/**
 * Sets the lesson both participants see in the classroom reader
 * (PUT /classes/:id/lesson): type, surah and ayah range, page, revision and
 * instructions. A range is all three of surah, first and last ayah, or none.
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
  const tType = useTranslations('classEnums.lessonType');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [rangeError, setRangeError] = useState<string>();
  const [form, setForm] = useState({
    lessonType: (initial?.lessonType ?? 'SABAQ') as LessonType,
    surahNumber: initial?.surahNumber ? String(initial.surahNumber) : '',
    fromAyah: initial?.fromAyah ? String(initial.fromAyah) : '',
    toAyah: initial?.toAyah ? String(initial.toAyah) : '',
    page: initial?.page ? String(initial.page) : '',
    previousRevision: initial?.previousRevision ?? '',
    instructions: initial?.instructions ?? '',
  });
  const surah = surahs.find((s) => String(s.number) === form.surahNumber);
  const set = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setRangeError(undefined);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(undefined);
    const surahNumber = toInt(form.surahNumber);
    const fromAyah = toInt(form.fromAyah);
    const toAyah = toInt(form.toAyah);
    const page = toInt(form.page);
    const given = [surahNumber, fromAyah, toAyah].filter((v) => v !== null).length;
    if (given !== 0 && given !== 3) {
      setRangeError(t('rangeAllOrNone'));
      return;
    }
    if (
      given === 3 &&
      (!surah ||
        Number.isNaN(fromAyah) ||
        Number.isNaN(toAyah) ||
        (fromAyah ?? 0) < 1 ||
        (toAyah ?? 0) < (fromAyah ?? 0) ||
        (toAyah ?? 0) > surah.ayahCount)
    ) {
      setRangeError(t('rangeInvalid', { max: surah?.ayahCount ?? 286 }));
      return;
    }
    if (page !== null && (Number.isNaN(page) || page < 1 || page > 604)) {
      setRangeError(t('pageInvalid'));
      return;
    }
    startTransition(async () => {
      const result = await setLessonAction({
        sessionId,
        lessonType: form.lessonType,
        surahNumber,
        fromAyah,
        toAyah,
        page,
        previousRevision: form.previousRevision.trim() || null,
        instructions: form.instructions.trim() || null,
      });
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
      <div className="grid gap-sm sm:grid-cols-2">
        <Field id="lesson-type" label={t('lessonType')}>
          <NativeSelect
            id="lesson-type"
            value={form.lessonType}
            onChange={(e) => set('lessonType', e.target.value)}
          >
            {LESSON_TYPE_VALUES.map((type) => (
              <option key={type} value={type}>
                {tType(type)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="lesson-page" label={t('page')} optionalLabel={tCommon('optional')}>
          <Input
            id="lesson-page"
            inputMode="numeric"
            dir="ltr"
            value={form.page}
            onChange={(e) => set('page', e.target.value)}
            placeholder="1–604"
          />
        </Field>
      </div>
      <fieldset className="space-y-sm rounded-xl border border-rule p-sm">
        <legend className="px-1 text-body-sm text-ink-2">{t('range')}</legend>
        <div className="grid gap-sm sm:grid-cols-[2fr_1fr_1fr]">
          <Field id="lesson-surah" label={t('surah')}>
            <NativeSelect
              id="lesson-surah"
              value={form.surahNumber}
              onChange={(e) => set('surahNumber', e.target.value)}
              aria-describedby={describedBy('lesson-surah', { error: rangeError })}
            >
              <option value="">{t('noSurah')}</option>
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {`${s.number}. ${s.transliteration} (${s.nameEnglish})`}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="lesson-from" label={t('fromAyah')}>
            <Input
              id="lesson-from"
              inputMode="numeric"
              dir="ltr"
              value={form.fromAyah}
              onChange={(e) => set('fromAyah', e.target.value)}
              aria-invalid={rangeError ? true : undefined}
            />
          </Field>
          <Field id="lesson-to" label={t('toAyah')}>
            <Input
              id="lesson-to"
              inputMode="numeric"
              dir="ltr"
              value={form.toAyah}
              onChange={(e) => set('toAyah', e.target.value)}
              aria-invalid={rangeError ? true : undefined}
            />
          </Field>
        </div>
        {surah && (
          <p className="text-body-sm text-ink-3">{t('ayahCount', { count: surah.ayahCount })}</p>
        )}
        {rangeError && (
          <p id="lesson-surah-error" role="alert" className="text-body-sm text-danger">
            {rangeError}
          </p>
        )}
      </fieldset>
      <Field id="lesson-revision" label={t('previousRevision')} optionalLabel={tCommon('optional')}>
        <Input
          id="lesson-revision"
          dir="auto"
          maxLength={500}
          value={form.previousRevision}
          onChange={(e) => set('previousRevision', e.target.value)}
        />
      </Field>
      <Field id="lesson-instructions" label={t('instructions')} optionalLabel={tCommon('optional')}>
        <Textarea
          id="lesson-instructions"
          dir="auto"
          rows={3}
          maxLength={2000}
          value={form.instructions}
          onChange={(e) => set('instructions', e.target.value)}
        />
      </Field>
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
