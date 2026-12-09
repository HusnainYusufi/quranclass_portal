'use client';

import { CheckIcon, HistoryIcon, MinusIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { saveAssessmentAction, submitAssessmentAction } from '@/app/[locale]/app/ustad/actions';
import { correctAssessmentAction } from '@/app/[locale]/app/ustad/learning-actions';
import { ASSESSMENT_RESULT_VALUES, LESSON_TYPE_VALUES } from '@/components/classroom/schemas';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { MistakesEditor, type MistakeDraft } from '@/components/lms/mistakes-editor';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import type { Assessment, AssessmentResult, Assignment, LessonType } from '@/lib/api/classes';
import {
  needsRange,
  QAIDA_MAX_LESSON,
  QAIDA_MAX_PAGE,
  TAJWEED_TOPICS,
  type AssessmentRevision,
} from '@/lib/api/lms-shared';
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
  qaidaLesson: string;
  qaidaPage: string;
  exercise: string;
  tajweedTopic: string;
  ratings: Record<Rating, number | null>;
  counters: Record<Counter, number>;
  mistakes: MistakeDraft[];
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
    qaidaLesson: str(assessment?.qaidaLesson ?? lesson?.qaidaLesson),
    qaidaPage: str(assessment?.qaidaPage ?? lesson?.qaidaPage),
    exercise: assessment?.exercise ?? '',
    tajweedTopic: assessment?.tajweedTopic ?? lesson?.tajweedTopic ?? '',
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
    mistakes: (assessment?.mistakes ?? []).map((m) => ({ ...m, note: m.note ?? '' })),
    homework: assessment?.homework ?? '',
    nextLesson: assessment?.nextLesson ?? '',
    notes: assessment?.notes ?? '',
  };
}

const int = (value: string) => (value.trim() ? Number(value) : null);

/** Fields an audited correction can change, in display order (backend REVISABLE_FIELDS). */
const REVISABLE = [
  'result',
  'lessonType',
  'completedSurah',
  'completedFromAyah',
  'completedToAyah',
  'qaidaLesson',
  'qaidaPage',
  'exercise',
  'tajweedTopic',
  'fluency',
  'pronunciation',
  'memorizationAccuracy',
  'preparation',
  'recitationMistakes',
  'tajweedMistakes',
  'hesitations',
  'teacherPrompts',
  'mistakes',
  'homework',
  'nextLesson',
  'notes',
] as const;
type Revisable = (typeof REVISABLE)[number];

function snapshotOf(assessment: Assessment): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const key of REVISABLE) values[key] = assessment[key] ?? null;
  values['mistakes'] = assessment.mistakes.map(({ surahNumber, ayahNumber, kind, note }) => ({
    surahNumber,
    ayahNumber,
    kind,
    note,
  }));
  return values;
}

/** What each correction changed: its "before" against the next state. Newest first. */
function changesOf(
  revisions: AssessmentRevision[],
  assessment: Assessment | null,
): { revision: AssessmentRevision; fields: Revisable[] }[] {
  const ordered = [...revisions].sort((a, b) => a.revision - b.revision);
  return ordered
    .map((revision, index) => {
      const after = ordered[index + 1]?.previous ?? (assessment ? snapshotOf(assessment) : {});
      const fields = REVISABLE.filter(
        (key) =>
          JSON.stringify(revision.previous[key] ?? null) !== JSON.stringify(after[key] ?? null),
      );
      return { revision, fields };
    })
    .reverse();
}

/**
 * The post-class assessment (PRD §10, §14). Fields follow the lesson type:
 * Sabaq, Sabqi and Manzil record the ayah range (required when passed),
 * Qaida lessons record the lesson, page and exercise, and Tajweed lessons the
 * topic. Ayah-level mistakes are listed one by one. Drafts save at any time;
 * after submission, corrections need a reason and are kept as revisions: the
 * Ustad within the correction window, academic supervisors at any time.
 */
export function AssessmentForm({
  sessionId,
  assessment,
  lesson,
  surahs,
  canSubmit,
  timeZone,
  revisions = [],
  canCorrect = false,
}: {
  sessionId: string;
  assessment: Assessment | null;
  lesson: Assignment | null;
  surahs: SurahOption[];
  canSubmit: boolean;
  timeZone: string;
  revisions?: AssessmentRevision[];
  /** The viewer may correct this submitted assessment now. */
  canCorrect?: boolean;
}) {
  const t = useTranslations('teaching.assessment');
  const tx = useTranslations('lms.assessment');
  const tResult = useTranslations('classEnums.assessmentResult');
  const tType = useTranslations('classEnums.lessonType');
  const tCounter = useTranslations('classroom.tally.counters');
  const tTopic = useTranslations('lms.topics');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [form, setForm] = useState(() => initialState(assessment, lesson));
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [correcting, setCorrecting] = useState(false);
  const [reason, setReason] = useState('');
  const [saving, startSave] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const submitted = assessment?.status === 'SUBMITTED';
  const locked = submitted && !correcting;
  const surah = surahs.find((s) => String(s.number) === form.completedSurah);
  const type = form.lessonType;
  const isQaida = type === 'QAIDA_LESSON';
  const isTajweed = type === 'TAJWEED';
  const rangeRequired = form.result === 'PASSED' && needsRange(type);
  const qaidaRequired = form.result === 'PASSED' && isQaida;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone });

  const patch = (next: Partial<FormState>) => {
    setForm((current) => ({ ...current, ...next }));
    setMissing([]);
    setError(undefined);
  };

  const payload = () => ({
    sessionId,
    result: form.result || null,
    lessonType: form.lessonType || null,
    completedSurah: isQaida ? null : int(form.completedSurah),
    completedFromAyah: isQaida ? null : int(form.completedFromAyah),
    completedToAyah: isQaida ? null : int(form.completedToAyah),
    qaidaLesson: isQaida ? int(form.qaidaLesson) : null,
    qaidaPage: isQaida ? int(form.qaidaPage) : null,
    exercise: isQaida ? form.exercise.trim() || null : null,
    tajweedTopic: isTajweed ? form.tajweedTopic || null : null,
    ...form.ratings,
    ...form.counters,
    mistakes: form.mistakes.map((m) => ({ ...m, note: m.note || null })),
    homework: form.homework.trim() || null,
    nextLesson: form.nextLesson.trim() || null,
    notes: form.notes.trim() || null,
  });

  const rangeState = (): 'empty' | 'valid' | 'invalid' => {
    const given = [form.completedSurah, form.completedFromAyah, form.completedToAyah].filter((v) =>
      v.trim(),
    ).length;
    if (given === 0) return 'empty';
    const from = int(form.completedFromAyah);
    const to = int(form.completedToAyah);
    if (given !== 3 || !surah || from === null || to === null) return 'invalid';
    return from >= 1 && to >= from && to <= surah.ayahCount ? 'valid' : 'invalid';
  };

  const qaidaValid = () => {
    const n = int(form.qaidaLesson);
    const page = int(form.qaidaPage);
    return (
      n !== null &&
      Number.isInteger(n) &&
      n >= 1 &&
      n <= QAIDA_MAX_LESSON &&
      (page === null || (Number.isInteger(page) && page >= 1 && page <= QAIDA_MAX_PAGE))
    );
  };

  const gaps = (): string[] => {
    const range = isQaida ? 'empty' : rangeState();
    return [
      !form.result && 'result',
      !form.lessonType && 'lessonType',
      ((rangeRequired && range !== 'valid') || range === 'invalid') && 'completedRange',
      qaidaRequired && !qaidaValid() && 'qaidaLesson',
    ].filter((gap): gap is string => Boolean(gap));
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
    const found = gaps();
    if (found.length > 0) {
      setMissing(found);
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

  const correct = () => {
    const found = gaps();
    if (reason.trim().length < 3) found.push('reason');
    if (found.length > 0) {
      setMissing(found);
      return;
    }
    startSubmit(async () => {
      const result = await correctAssessmentAction({ ...payload(), reason: reason.trim() });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(tx('corrected'));
      setCorrecting(false);
      setReason('');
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
            {t('submittedOn', { when: when(assessment.submittedAt) })}
          </p>
        )}
      </header>
      {!canSubmit && !submitted && (
        <p className="mb-md text-body-sm text-ink-3">{t('draftOnly')}</p>
      )}
      {submitted && !correcting && (
        <div className="mb-md flex flex-wrap items-center justify-between gap-sm rounded-xl bg-paper-sunken p-sm text-body-sm text-ink-2">
          <p>
            {canCorrect
              ? assessment?.correctableUntil
                ? tx('correctUntil', { when: when(assessment.correctableUntil) })
                : tx('correctAnyTime')
              : tx('correctClosed')}
          </p>
          {canCorrect && (
            <Button variant="outline" size="sm" onClick={() => setCorrecting(true)}>
              <PencilIcon aria-hidden="true" />
              {tx('correct')}
            </Button>
          )}
        </div>
      )}

      <fieldset disabled={locked} className="space-y-lg">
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

        {isQaida ? (
          <fieldset className="space-y-xs">
            <legend className="text-body-sm font-medium text-ink-1">{tx('qaidaTitle')}</legend>
            <div className="grid gap-sm sm:grid-cols-[1fr_1fr_2fr]">
              <Field
                id="as-qaida-lesson"
                label={tx('qaidaLesson')}
                error={
                  missing.includes('qaidaLesson')
                    ? tx('qaidaRequired', { max: QAIDA_MAX_LESSON })
                    : undefined
                }
              >
                <Input
                  id="as-qaida-lesson"
                  inputMode="numeric"
                  dir="ltr"
                  value={form.qaidaLesson}
                  onChange={(e) => patch({ qaidaLesson: e.target.value })}
                  aria-invalid={missing.includes('qaidaLesson') ? true : undefined}
                />
              </Field>
              <Field id="as-qaida-page" label={tx('qaidaPage')}>
                <Input
                  id="as-qaida-page"
                  inputMode="numeric"
                  dir="ltr"
                  value={form.qaidaPage}
                  onChange={(e) => patch({ qaidaPage: e.target.value })}
                />
              </Field>
              <Field id="as-exercise" label={tx('exercise')}>
                <Input
                  id="as-exercise"
                  dir="auto"
                  maxLength={500}
                  value={form.exercise}
                  onChange={(e) => patch({ exercise: e.target.value })}
                />
              </Field>
            </div>
          </fieldset>
        ) : (
          <>
            {isTajweed && (
              <Field id="as-topic" label={tx('tajweedTopic')}>
                <NativeSelect
                  id="as-topic"
                  value={form.tajweedTopic}
                  onChange={(e) => patch({ tajweedTopic: e.target.value })}
                >
                  <option value="">{t('choose')}</option>
                  {TAJWEED_TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {tTopic(topic)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            )}
            <fieldset className="space-y-xs">
              <legend className="text-body-sm font-medium text-ink-1">
                {t('covered')}
                {!rangeRequired && (
                  <span className="ms-1 font-normal text-ink-3">({tx('optional')})</span>
                )}
              </legend>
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
          </>
        )}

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

        <MistakesEditor
          value={form.mistakes}
          onChange={(mistakes) => patch({ mistakes })}
          surahs={surahs}
          defaultSurah={int(form.completedSurah) ?? lesson?.surahNumber ?? null}
          disabled={locked}
        />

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

        {correcting && (
          <Field
            id="as-reason"
            label={tx('reason')}
            hint={tx('reasonHint')}
            error={missing.includes('reason') ? tx('reasonRequired') : undefined}
          >
            <Textarea
              id="as-reason"
              dir="auto"
              rows={2}
              maxLength={1000}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setMissing([]);
              }}
              aria-invalid={missing.includes('reason') ? true : undefined}
              aria-describedby="as-reason-hint"
            />
          </Field>
        )}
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
      {correcting && (
        <div className="mt-lg flex flex-wrap justify-end gap-sm">
          <Button
            variant="ghost"
            onClick={() => {
              setCorrecting(false);
              setForm(initialState(assessment, lesson));
              setMissing([]);
            }}
            disabled={submitting}
          >
            {tx('cancelCorrection')}
          </Button>
          <Button onClick={correct} disabled={submitting}>
            {submitting ? t('saving') : tx('saveCorrection')}
          </Button>
        </div>
      )}

      {revisions.length > 0 && (
        <details className="mt-lg border-t border-rule pt-md">
          <summary className="flex min-h-11 cursor-pointer items-center gap-xs text-body-sm font-medium text-ink-1">
            <HistoryIcon aria-hidden="true" className="size-4 text-ink-3" />
            {tx('history', { count: revisions.length })}
          </summary>
          <ol className="mt-sm space-y-sm">
            {changesOf(revisions, assessment).map(({ revision, fields }) => (
              <li key={revision.revision} className="rounded-xl bg-paper-sunken p-sm text-body-sm">
                <p className="text-ink-1">
                  {tx('revisionLine', {
                    n: revision.revision,
                    who: revision.editedByName ?? tx('someone'),
                    when: when(revision.createdAt),
                  })}
                </p>
                <p className="text-ink-2" dir="auto">
                  {revision.reason}
                </p>
                {fields.length > 0 && (
                  <p className="text-ink-3">
                    {tx('changed', {
                      fields: fields.map((key) => tx(`fields.${key}`)).join(' · '),
                    })}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
