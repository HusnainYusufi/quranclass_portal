'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import {
  getCurriculumAction,
  listCurriculaAction,
} from '@/app/[locale]/app/ustad/learning-actions';
import { LESSON_TYPE_VALUES } from '@/components/classroom/schemas';
import { describedBy, Field } from '@/components/onboarding/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Assignment, LessonType } from '@/lib/api/classes';
import {
  QAIDA_MAX_LESSON,
  QAIDA_MAX_PAGE,
  TAJWEED_TOPICS,
  type CurriculumLesson,
  type CurriculumOption,
} from '@/lib/api/lms-shared';

export interface SurahPick {
  number: number;
  transliteration: string;
  nameEnglish: string;
  ayahCount: number;
}

export interface LessonFieldsState {
  curriculumId: string;
  lessonId: string;
  lessonType: LessonType;
  surahNumber: string;
  fromAyah: string;
  toAyah: string;
  page: string;
  qaidaLesson: string;
  qaidaPage: string;
  tajweedTopic: string;
  previousRevision: string;
  instructions: string;
}

export function lessonFieldsFrom(initial: Assignment | null): LessonFieldsState {
  const str = (n: number | null | undefined) => (n ? String(n) : '');
  return {
    curriculumId: initial?.curriculumId ?? '',
    lessonId: initial?.lessonId ?? '',
    lessonType: initial?.lessonType ?? 'SABAQ',
    surahNumber: str(initial?.surahNumber),
    fromAyah: str(initial?.fromAyah),
    toAyah: str(initial?.toAyah),
    page: str(initial?.page),
    qaidaLesson: str(initial?.qaidaLesson),
    qaidaPage: str(initial?.qaidaPage),
    tajweedTopic: initial?.tajweedTopic ?? '',
    previousRevision: initial?.previousRevision ?? '',
    instructions: initial?.instructions ?? '',
  };
}

const toInt = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
};

type Translate = ReturnType<typeof useTranslations<'lms.lessonFields'>>;

/**
 * Validates the fields and builds the API body, or returns the message for
 * the first problem. A range is all of surah, first and last ayah, or none.
 */
export function lessonFieldsPayload(
  form: LessonFieldsState,
  surahs: SurahPick[],
  t: Translate,
): { ok: true; body: Record<string, string | number | null> } | { ok: false; error: string } {
  const qaida = form.lessonType === 'QAIDA_LESSON';
  const surahNumber = qaida ? null : toInt(form.surahNumber);
  const fromAyah = qaida ? null : toInt(form.fromAyah);
  const toAyah = qaida ? null : toInt(form.toAyah);
  const page = toInt(form.page);
  const qaidaLesson = qaida ? toInt(form.qaidaLesson) : null;
  const qaidaPage = qaida ? toInt(form.qaidaPage) : null;
  const surah = surahs.find((s) => s.number === surahNumber);
  const given = [surahNumber, fromAyah, toAyah].filter((v) => v !== null).length;
  if (given !== 0 && given !== 3) return { ok: false, error: t('rangeAllOrNone') };
  if (
    given === 3 &&
    (!surah ||
      Number.isNaN(fromAyah) ||
      Number.isNaN(toAyah) ||
      (fromAyah ?? 0) < 1 ||
      (toAyah ?? 0) < (fromAyah ?? 0) ||
      (toAyah ?? 0) > surah.ayahCount)
  ) {
    return { ok: false, error: t('rangeInvalid', { max: surah?.ayahCount ?? 286 }) };
  }
  if (page !== null && (Number.isNaN(page) || page < 1 || page > 604)) {
    return { ok: false, error: t('pageInvalid') };
  }
  if (
    qaidaLesson !== null &&
    (Number.isNaN(qaidaLesson) || qaidaLesson < 1 || qaidaLesson > QAIDA_MAX_LESSON)
  ) {
    return { ok: false, error: t('qaidaLessonInvalid', { max: QAIDA_MAX_LESSON }) };
  }
  if (
    qaidaPage !== null &&
    (Number.isNaN(qaidaPage) || qaidaPage < 1 || qaidaPage > QAIDA_MAX_PAGE)
  ) {
    return { ok: false, error: t('qaidaPageInvalid', { max: QAIDA_MAX_PAGE }) };
  }
  return {
    ok: true,
    body: {
      lessonType: form.lessonType,
      curriculumId: form.curriculumId || null,
      lessonId: form.lessonId || null,
      surahNumber,
      fromAyah,
      toAyah,
      page,
      qaidaLesson,
      qaidaPage,
      tajweedTopic: form.lessonType === 'TAJWEED' ? form.tajweedTopic || null : null,
      previousRevision: form.previousRevision.trim() || null,
      instructions: form.instructions.trim() || null,
    },
  };
}

/**
 * The lesson's fields (PRD §13): an optional program lesson from a published
 * curriculum, the lesson type, and the detail that type needs. Picking a
 * program lesson fills in its type, range, Qaida lesson or Tajweed topic.
 */
export function LessonFields({
  form,
  onChange,
  surahs,
  error,
}: {
  form: LessonFieldsState;
  onChange: (next: LessonFieldsState) => void;
  surahs: SurahPick[];
  error?: string;
}) {
  const t = useTranslations('lms.lessonFields');
  const tType = useTranslations('classEnums.lessonType');
  const tTopic = useTranslations('lms.topics');
  const tCommon = useTranslations('common');
  const id = useId();
  const [curricula, setCurricula] = useState<CurriculumOption[] | null>(null);
  const [loaded, setLoaded] = useState<{ curriculumId: string; lessons: CurriculumLesson[] }>();
  // Lessons of the chosen program; empty while it loads or when none is chosen.
  const lessons =
    form.curriculumId && loaded?.curriculumId === form.curriculumId ? loaded.lessons : [];
  const surah = surahs.find((s) => String(s.number) === form.surahNumber);
  const set = (patch: Partial<LessonFieldsState>) => onChange({ ...form, ...patch });

  useEffect(() => {
    let live = true;
    void listCurriculaAction().then((result) => {
      if (live) setCurricula(result.ok ? result.data : []);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const curriculumId = form.curriculumId;
    if (!curriculumId) return;
    let live = true;
    void getCurriculumAction({ curriculumId }).then((result) => {
      if (live) setLoaded({ curriculumId, lessons: result.ok ? result.data.lessons : [] });
    });
    return () => {
      live = false;
    };
  }, [form.curriculumId]);

  const pickLesson = (lessonId: string) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson) {
      set({ lessonId: '' });
      return;
    }
    const str = (n: number | null) => (n ? String(n) : '');
    set({
      lessonId,
      lessonType: lesson.lessonType,
      surahNumber: str(lesson.surahNumber),
      fromAyah: str(lesson.fromAyah),
      toAyah: str(lesson.toAyah),
      qaidaLesson: str(lesson.qaidaLesson),
      qaidaPage: str(lesson.qaidaPage),
      tajweedTopic: lesson.tajweedTopic ?? '',
    });
  };

  const qaida = form.lessonType === 'QAIDA_LESSON';

  return (
    <div className="space-y-md">
      <fieldset className="space-y-sm rounded-xl border border-rule p-sm">
        <legend className="px-1 text-body-sm text-ink-2">{t('program')}</legend>
        <div className="grid gap-sm sm:grid-cols-2">
          <Field
            id={`${id}-curriculum`}
            label={t('curriculum')}
            optionalLabel={tCommon('optional')}
          >
            <NativeSelect
              id={`${id}-curriculum`}
              value={form.curriculumId}
              disabled={curricula === null}
              onChange={(e) => set({ curriculumId: e.target.value, lessonId: '' })}
            >
              <option value="">{curricula === null ? t('loading') : t('noCurriculum')}</option>
              {(curricula ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id={`${id}-lesson`} label={t('lesson')} optionalLabel={tCommon('optional')}>
            <NativeSelect
              id={`${id}-lesson`}
              value={form.lessonId}
              disabled={!form.curriculumId || lessons.length === 0}
              onChange={(e) => pickLesson(e.target.value)}
            >
              <option value="">{t('noLesson')}</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {t('lessonOption', { n: l.sequence, title: l.title })}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        {curricula !== null && curricula.length === 0 && (
          <p className="text-body-sm text-ink-3">{t('noPublished')}</p>
        )}
      </fieldset>

      <div className="grid gap-sm sm:grid-cols-2">
        <Field id={`${id}-type`} label={t('lessonType')}>
          <NativeSelect
            id={`${id}-type`}
            value={form.lessonType}
            onChange={(e) => set({ lessonType: e.target.value as LessonType })}
          >
            {LESSON_TYPE_VALUES.map((type) => (
              <option key={type} value={type}>
                {tType(type)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id={`${id}-page`} label={t('mushafPage')} optionalLabel={tCommon('optional')}>
          <Input
            id={`${id}-page`}
            inputMode="numeric"
            dir="ltr"
            value={form.page}
            onChange={(e) => set({ page: e.target.value })}
            placeholder="1–604"
          />
        </Field>
      </div>

      {qaida ? (
        <div className="grid gap-sm sm:grid-cols-2">
          <Field id={`${id}-qaida`} label={t('qaidaLesson')}>
            <Input
              id={`${id}-qaida`}
              inputMode="numeric"
              dir="ltr"
              value={form.qaidaLesson}
              onChange={(e) => set({ qaidaLesson: e.target.value })}
              placeholder={`1–${QAIDA_MAX_LESSON}`}
            />
          </Field>
          <Field id={`${id}-qaida-page`} label={t('qaidaPage')} optionalLabel={tCommon('optional')}>
            <Input
              id={`${id}-qaida-page`}
              inputMode="numeric"
              dir="ltr"
              value={form.qaidaPage}
              onChange={(e) => set({ qaidaPage: e.target.value })}
            />
          </Field>
        </div>
      ) : (
        <>
          {form.lessonType === 'TAJWEED' && (
            <Field id={`${id}-topic`} label={t('tajweedTopic')}>
              <NativeSelect
                id={`${id}-topic`}
                value={form.tajweedTopic}
                onChange={(e) => set({ tajweedTopic: e.target.value })}
              >
                <option value="">{t('chooseTopic')}</option>
                {TAJWEED_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {tTopic(topic)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          <fieldset className="space-y-sm rounded-xl border border-rule p-sm">
            <legend className="px-1 text-body-sm text-ink-2">{t('range')}</legend>
            <div className="grid gap-sm sm:grid-cols-[2fr_1fr_1fr]">
              <Field id={`${id}-surah`} label={t('surah')}>
                <NativeSelect
                  id={`${id}-surah`}
                  value={form.surahNumber}
                  onChange={(e) => set({ surahNumber: e.target.value })}
                  aria-describedby={describedBy(`${id}-surah`, { error })}
                >
                  <option value="">{t('noSurah')}</option>
                  {surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {`${s.number}. ${s.transliteration} (${s.nameEnglish})`}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field id={`${id}-from`} label={t('fromAyah')}>
                <Input
                  id={`${id}-from`}
                  inputMode="numeric"
                  dir="ltr"
                  value={form.fromAyah}
                  onChange={(e) => set({ fromAyah: e.target.value })}
                  aria-invalid={error ? true : undefined}
                />
              </Field>
              <Field id={`${id}-to`} label={t('toAyah')}>
                <Input
                  id={`${id}-to`}
                  inputMode="numeric"
                  dir="ltr"
                  value={form.toAyah}
                  onChange={(e) => set({ toAyah: e.target.value })}
                  aria-invalid={error ? true : undefined}
                />
              </Field>
            </div>
            {surah && (
              <p className="text-body-sm text-ink-3">
                {t('ayahCount', { count: surah.ayahCount })}
              </p>
            )}
          </fieldset>
        </>
      )}

      {error && (
        <p id={`${id}-surah-error`} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}

      <Field
        id={`${id}-revision`}
        label={t('previousRevision')}
        optionalLabel={tCommon('optional')}
      >
        <Input
          id={`${id}-revision`}
          dir="auto"
          maxLength={500}
          value={form.previousRevision}
          onChange={(e) => set({ previousRevision: e.target.value })}
        />
      </Field>
      <Field
        id={`${id}-instructions`}
        label={t('instructions')}
        optionalLabel={tCommon('optional')}
      >
        <Textarea
          id={`${id}-instructions`}
          dir="auto"
          rows={3}
          maxLength={2000}
          value={form.instructions}
          onChange={(e) => set({ instructions: e.target.value })}
        />
      </Field>
    </div>
  );
}
