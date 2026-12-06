'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { saveLessonAction } from '@/app/[locale]/admin/curriculum/actions';
import { FormDialog } from '@/components/admin-trust/form-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Lesson } from '@/lib/api/admin-learning';
import { LESSON_TYPES, type LessonType } from '@/lib/api/admin-learning-shared';

/** Surah metadata the pickers need. Names and ayah counts only, never text. */
export interface SurahOption {
  number: number;
  nameEnglish: string;
  transliteration: string;
  ayahCount: number;
}

type Errors = Partial<Record<'title' | 'range', string>>;

/** Add or edit a lesson. A Quran range is a surah plus first and last ayah, checked against the surah's length. */
export function LessonDialog({
  curriculumId,
  lesson,
  surahs,
}: {
  curriculumId: string;
  lesson?: Lesson;
  surahs: SurahOption[];
}) {
  const t = useTranslations('adminTrust.curriculum');
  const tType = useTranslations('adminTrust.enums.lessonType');
  const problem = useProblemMessage();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [titleUr, setTitleUr] = useState(lesson?.titleUr ?? '');
  const [lessonType, setLessonType] = useState<LessonType>(lesson?.lessonType ?? 'SABAQ');
  const [objectives, setObjectives] = useState(lesson?.objectives ?? '');
  const [content, setContent] = useState(lesson?.content ?? '');
  const [surah, setSurah] = useState(lesson?.surahNumber ? String(lesson.surahNumber) : '');
  const [fromAyah, setFromAyah] = useState(lesson?.fromAyah ? String(lesson.fromAyah) : '');
  const [toAyah, setToAyah] = useState(lesson?.toAyah ? String(lesson.toAyah) : '');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const selected = surahs.find((item) => String(item.number) === surah);

  const validate = (): Errors => {
    const next: Errors = {};
    if (title.trim().length === 0) next.title = t('required');
    if (surah) {
      const from = Number(fromAyah);
      const to = Number(toAyah);
      const max = selected?.ayahCount ?? 286;
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1)
        next.range = t('rangeMissing');
      else if (from > to) next.range = t('rangeOrder');
      else if (to > max) next.range = t('rangeTooLong', { max });
    }
    return next;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (next.title || next.range) return;
    setError(undefined);
    startTransition(async () => {
      const result = await saveLessonAction({
        curriculumId,
        ...(lesson ? { lessonId: lesson.id } : {}),
        title: title.trim(),
        titleUr: titleUr.trim() || null,
        objectives: objectives.trim() || null,
        content: content.trim() || null,
        lessonType,
        surahNumber: surah ? Number(surah) : null,
        fromAyah: surah ? Number(fromAyah) : null,
        toAyah: surah ? Number(toAyah) : null,
      });
      if (!result.ok) {
        if (result.error.code === 'invalid-ayah-range') setErrors({ range: problem(result.error) });
        else setError(problem(result.error));
        return;
      }
      toast.success(t(lesson ? 'lessonSaved' : 'lessonAdded'));
      setOpen(false);
      if (!lesson) {
        setTitle('');
        setTitleUr('');
        setObjectives('');
        setContent('');
        setSurah('');
        setFromAyah('');
        setToAyah('');
      }
    });
  };

  const rangeHint = selected ? t('rangeHint', { count: selected.ayahCount }) : t('rangeOptional');

  return (
    <FormDialog
      trigger={
        lesson ? (
          <Button variant="ghost" size="sm">
            <PencilIcon aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{t('edit')}</span>
            <span className="sr-only">{lesson.title}</span>
          </Button>
        ) : (
          <Button variant="outline">
            <PlusIcon aria-hidden="true" />
            {t('addLesson')}
          </Button>
        )
      }
      title={t(lesson ? 'editLesson' : 'addLesson')}
      description={t('lessonDescription')}
      onSubmit={onSubmit}
      pending={pending}
      open={open}
      setOpen={(next) => {
        setOpen(next);
        if (!next) {
          setErrors({});
          setError(undefined);
        }
      }}
      error={error}
      isNew={!lesson}
      className="sm:max-w-2xl"
    >
      <div className="grid gap-md sm:grid-cols-[1fr_12rem]">
        <Field id={`${uid}-title`} label={t('lessonTitle')} error={errors.title}>
          <Input
            id={`${uid}-title`}
            dir="ltr"
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={describedBy(`${uid}-title`, { error: errors.title })}
          />
        </Field>
        <Field id={`${uid}-type`} label={t('lessonType')}>
          <NativeSelect
            id={`${uid}-type`}
            value={lessonType}
            onChange={(event) => setLessonType(event.target.value as LessonType)}
          >
            {LESSON_TYPES.map((value) => (
              <option key={value} value={value}>
                {tType(value)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id={`${uid}-title-ur`} label={t('lessonTitleUr')} optionalLabel={t('optional')}>
        <Input
          id={`${uid}-title-ur`}
          dir="rtl"
          lang="ur"
          maxLength={160}
          value={titleUr}
          onChange={(event) => setTitleUr(event.target.value)}
        />
      </Field>
      <fieldset className="space-y-sm rounded-xl border border-rule p-md">
        <legend className="px-1 text-body-sm text-ink-2">{t('quranRange')}</legend>
        <div className="grid gap-sm sm:grid-cols-[1fr_6rem_6rem]">
          <Field id={`${uid}-surah`} label={t('surah')}>
            <NativeSelect
              id={`${uid}-surah`}
              value={surah}
              onChange={(event) => {
                setSurah(event.target.value);
                setErrors((current) => ({ ...current, range: undefined }));
                if (!event.target.value) {
                  setFromAyah('');
                  setToAyah('');
                }
              }}
            >
              <option value="">{t('noSurah')}</option>
              {surahs.map((item) => (
                <option key={item.number} value={item.number}>
                  {item.number}. {item.transliteration} ({item.nameEnglish})
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id={`${uid}-from`} label={t('fromAyah')}>
            <Input
              id={`${uid}-from`}
              type="number"
              inputMode="numeric"
              dir="ltr"
              min={1}
              max={selected?.ayahCount}
              disabled={!surah}
              value={fromAyah}
              onChange={(event) => setFromAyah(event.target.value)}
              aria-invalid={errors.range ? true : undefined}
              aria-describedby={`${uid}-range-hint${errors.range ? ` ${uid}-range-error` : ''}`}
            />
          </Field>
          <Field id={`${uid}-to`} label={t('toAyah')}>
            <Input
              id={`${uid}-to`}
              type="number"
              inputMode="numeric"
              dir="ltr"
              min={1}
              max={selected?.ayahCount}
              disabled={!surah}
              value={toAyah}
              onChange={(event) => setToAyah(event.target.value)}
              aria-invalid={errors.range ? true : undefined}
              aria-describedby={`${uid}-range-hint${errors.range ? ` ${uid}-range-error` : ''}`}
            />
          </Field>
        </div>
        <p id={`${uid}-range-hint`} className="text-body-sm text-ink-3">
          {rangeHint}
        </p>
        {errors.range && (
          <p id={`${uid}-range-error`} className="text-body-sm text-danger">
            {errors.range}
          </p>
        )}
      </fieldset>
      <Field id={`${uid}-objectives`} label={t('objectives')} optionalLabel={t('optional')}>
        <Textarea
          id={`${uid}-objectives`}
          dir="auto"
          rows={3}
          maxLength={2000}
          value={objectives}
          onChange={(event) => setObjectives(event.target.value)}
        />
      </Field>
      <Field
        id={`${uid}-content`}
        label={t('teacherNotes')}
        hint={t('teacherNotesHint')}
        optionalLabel={t('optional')}
      >
        <Textarea
          id={`${uid}-content`}
          dir="auto"
          rows={5}
          maxLength={20_000}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          aria-describedby={`${uid}-content-hint`}
        />
      </Field>
    </FormDialog>
  );
}
