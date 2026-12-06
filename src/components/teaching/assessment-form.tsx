'use client';

import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { saveAssessmentAction, submitAssessmentAction } from '@/app/[locale]/app/ustad/actions';
import { ASSESSMENT_RESULT_VALUES, LESSON_TYPE_VALUES } from '@/components/classroom/schemas';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Assessment, AssessmentResult, Assignment, LessonType } from '@/lib/api/classes';
import { cn } from '@/lib/utils';
import type { SurahOption } from './lesson-form';

const RATINGS = ['fluency', 'pronunciation', 'memorizationAccuracy', 'preparation'] as const;
const COUNTERS = [
  'recitationMistakes',
  'tajweedMistakes',
  'hesitations',
  'teacherPrompts',
] as const;
type Rating = (typeof RATINGS)[number];
type Counter = (typeof COUNTERS)[number];

interface FormState {
  result: AssessmentResult | '';
  lessonType: LessonType | '';
  completedSurah: string;
  completedFromAyah: string;
  completedToAyah: string;
  ratings: Record<Rating, number | null>;
  counters: Record<Counter, number>;
  homework: string;
  nextLesson: string;
  notes: string;
}

function initialState(assessment: Assessment | null, lesson: Assignment | null): FormState {
  const str = (n: number | null | undefined) => (n ? String(n) : '');
  return {
    result: assessment?.result ?? '',
    lessonType: assessment?.lessonType ?? lesson?.lessonType ?? '',
    completedSurah: str(assessment?.completedSurah ?? lesson?.surahNumber),
    completedFromAyah: str(assessment?.completedFromAyah ?? lesson?.fromAyah),
    completedToAyah: str(assessment?.completedToAyah ?? lesson?.toAyah),
    ratings: {
      fluency: assessment?.fluency ?? null,
      pronunciation: assessment?.pronunciation ?? null,
      memorizationAccuracy: assessment?.memorizationAccuracy ?? null,
      preparation: assessment?.preparation ?? null,
    },
    counters: {
      recitationMistakes: assessment?.recitationMistakes ?? 0,
      tajweedMistakes: assessment?.tajweedMistakes ?? 0,
      hesitations: assessment?.hesitations ?? 0,
      teacherPrompts: assessment?.teacherPrompts ?? 0,
    },
    homework: assessment?.homework ?? '',
    nextLesson: assessment?.nextLesson ?? '',
    notes: assessment?.notes ?? '',
  };
}

const int = (value: string) => (value.trim() ? Number(value) : null);

/**
 * The post-class assessment (PRD §10): result, what was covered, four
 * 1–5 ratings, mistake counts and the next steps. Drafts save at any time;
 * submitting is final once the class is completed or interrupted.
 */
export function AssessmentForm({
  sessionId,
  assessment,
  lesson,
  surahs,
  canSubmit,
  timeZone,
}: {
  sessionId: string;
  assessment: Assessment | null;
  lesson: Assignment | null;
  surahs: SurahOption[];
  canSubmit: boolean;
  timeZone: string;
}) {
  const t = useTranslations('teaching.assessment');
  const tResult = useTranslations('classEnums.assessmentResult');
  const tType = useTranslations('classEnums.lessonType');
  const tCounter = useTranslations('classroom.tally.counters');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [form, setForm] = useState(() => initialState(assessment, lesson));
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [saving, startSave] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const submitted = assessment?.status === 'SUBMITTED';
  const surah = surahs.find((s) => String(s.number) === form.completedSurah);

  const patch = (next: Partial<FormState>) => {
    setForm((current) => ({ ...current, ...next }));
    setMissing([]);
    setError(undefined);
  };

  const payload = () => ({
    sessionId,
    result: form.result || null,
    lessonType: form.lessonType || null,
    completedSurah: int(form.completedSurah),
    completedFromAyah: int(form.completedFromAyah),
    completedToAyah: int(form.completedToAyah),
    ...form.ratings,
    ...form.counters,
    homework: form.homework.trim() || null,
    nextLesson: form.nextLesson.trim() || null,
    notes: form.notes.trim() || null,
  });

  const rangeValid = () => {
    const from = int(form.completedFromAyah);
    const to = int(form.completedToAyah);
    if (!surah || from === null || to === null) return false;
    return from >= 1 && to >= from && to <= surah.ayahCount;
  };

  const save = () =>
    startSave(async () => {
      const result = await saveAssessmentAction(payload());
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('draftSaved'));
    });

  const submit = () => {
    const gaps = [
      !form.result && 'result',
      !form.lessonType && 'lessonType',
      !rangeValid() && 'completedRange',
    ].filter((gap): gap is string => Boolean(gap));
    if (gaps.length > 0) {
      setMissing(gaps);
      return;
    }
    startSubmit(async () => {
      const result = await submitAssessmentAction(payload());
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('submittedToast'));
    });
  };

  return (
    <section
      id="assessment"
      aria-labelledby="assessment-title"
      className="scroll-mt-24 rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <header className="mb-md flex flex-wrap items-baseline justify-between gap-sm">
        <h2 id="assessment-title" className="headline text-h3">
          {t('title')}
        </h2>
        {submitted && assessment?.submittedAt && (
          <p className="inline-flex items-center gap-1 text-body-sm text-ok">
            <CheckIcon aria-hidden="true" className="size-4" />
            {t('submittedOn', {
              when: format.dateTime(new Date(assessment.submittedAt), {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone,
              }),
            })}
          </p>
        )}
      </header>
      {!canSubmit && !submitted && (
        <p className="mb-md text-body-sm text-ink-3">{t('draftOnly')}</p>
      )}

      <fieldset disabled={submitted} className="space-y-lg">
        <div className="grid gap-md sm:grid-cols-2">
          <Field
            id="as-result"
            label={t('result')}
            error={missing.includes('result') ? t('required') : undefined}
          >
            <NativeSelect
              id="as-result"
              value={form.result}
              onChange={(e) => patch({ result: e.target.value as AssessmentResult })}
              aria-invalid={missing.includes('result') ? true : undefined}
            >
              <option value="">{t('choose')}</option>
              {ASSESSMENT_RESULT_VALUES.map((value) => (
                <option key={value} value={value}>
                  {tResult(value)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field
            id="as-type"
            label={t('lessonType')}
            error={missing.includes('lessonType') ? t('required') : undefined}
          >
            <NativeSelect
              id="as-type"
              value={form.lessonType}
              onChange={(e) => patch({ lessonType: e.target.value as LessonType })}
              aria-invalid={missing.includes('lessonType') ? true : undefined}
            >
              <option value="">{t('choose')}</option>
              {LESSON_TYPE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {tType(value)}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        <fieldset className="space-y-xs">
          <legend className="text-body-sm font-medium text-ink-1">{t('covered')}</legend>
          <div className="grid gap-sm sm:grid-cols-[2fr_1fr_1fr]">
            <NativeSelect
              aria-label={t('surah')}
              value={form.completedSurah}
              onChange={(e) => patch({ completedSurah: e.target.value })}
              aria-invalid={missing.includes('completedRange') ? true : undefined}
            >
              <option value="">{t('chooseSurah')}</option>
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.transliteration} ({s.nameEnglish})
                </option>
              ))}
            </NativeSelect>
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={surah?.ayahCount ?? 286}
              aria-label={t('fromAyah')}
              placeholder={t('fromAyah')}
              value={form.completedFromAyah}
              onChange={(e) => patch({ completedFromAyah: e.target.value })}
              aria-invalid={missing.includes('completedRange') ? true : undefined}
            />
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={surah?.ayahCount ?? 286}
              aria-label={t('toAyah')}
              placeholder={t('toAyah')}
              value={form.completedToAyah}
              onChange={(e) => patch({ completedToAyah: e.target.value })}
              aria-invalid={missing.includes('completedRange') ? true : undefined}
            />
          </div>
          {missing.includes('completedRange') && (
            <p role="alert" className="text-body-sm text-danger">
              {t('rangeRequired', { max: surah?.ayahCount ?? 286 })}
            </p>
          )}
        </fieldset>

        <div className="grid gap-md sm:grid-cols-2">
          {RATINGS.map((key) => (
            <fieldset key={key} className="space-y-xs">
              <legend className="text-body-sm font-medium text-ink-1">{t(`ratings.${key}`)}</legend>
              <div className="flex gap-1" role="radiogroup">
                {[1, 2, 3, 4, 5].map((value) => {
                  const checked = form.ratings[key] === value;
                  return (
                    <label
                      key={value}
                      className={cn(
                        'relative grid size-11 cursor-pointer place-items-center rounded-lg border border-rule tabular text-body-sm transition-colors duration-[200ms]',
                        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                        checked
                          ? 'border-green bg-green text-on-green'
                          : 'hover:border-rule-strong',
                      )}
                    >
                      <input
                        type="radio"
                        name={`rating-${key}`}
                        value={value}
                        checked={checked}
                        onChange={() => patch({ ratings: { ...form.ratings, [key]: value } })}
                        className="sr-only"
                      />
                      {value}
                      <span className="sr-only"> {t('outOf')}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-sm sm:grid-cols-4">
          {COUNTERS.map((key) => (
            <div key={key} className="rounded-xl border border-rule p-sm text-center">
              <p className="text-label text-ink-3">{tCounter(key)}</p>
              <p className="my-1 tabular text-h3 font-semibold text-ink-1" aria-live="polite">
                {form.counters[key]}
              </p>
              <div className="flex justify-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={t('decrease', { counter: tCounter(key) })}
                  onClick={() =>
                    patch({
                      counters: { ...form.counters, [key]: Math.max(0, form.counters[key] - 1) },
                    })
                  }
                >
                  <MinusIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={t('increase', { counter: tCounter(key) })}
                  onClick={() =>
                    patch({
                      counters: { ...form.counters, [key]: Math.min(500, form.counters[key] + 1) },
                    })
                  }
                >
                  <PlusIcon aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Field id="as-homework" label={t('homework')} hint={t('homeworkHint')}>
          <Textarea
            id="as-homework"
            dir="auto"
            rows={3}
            maxLength={2000}
            value={form.homework}
            onChange={(e) => patch({ homework: e.target.value })}
            aria-describedby="as-homework-hint"
          />
        </Field>
        <Field id="as-next" label={t('nextLesson')}>
          <Input
            id="as-next"
            dir="auto"
            maxLength={500}
            value={form.nextLesson}
            onChange={(e) => patch({ nextLesson: e.target.value })}
          />
        </Field>
        <Field id="as-notes" label={t('notes')} hint={t('notesHint')}>
          <Textarea
            id="as-notes"
            dir="auto"
            rows={3}
            maxLength={4000}
            value={form.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            aria-describedby="as-notes-hint"
          />
        </Field>
      </fieldset>

      {error && (
        <p role="alert" className="mt-md text-body-sm text-danger">
          {error}
        </p>
      )}
      {missing.length > 0 && (
        <p role="alert" className="mt-md text-body-sm text-danger">
          {t('incomplete')}
        </p>
      )}
      {!submitted && (
        <div className="mt-lg flex flex-wrap justify-end gap-sm">
          <Button variant="outline" onClick={save} disabled={saving || submitting}>
            {saving ? t('saving') : t('saveDraft')}
          </Button>
          {canSubmit && (
            <Button onClick={submit} disabled={saving || submitting}>
              {submitting ? t('submitting') : t('submit')}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
