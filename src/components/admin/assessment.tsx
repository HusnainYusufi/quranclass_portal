'use client';

import { TriangleAlertIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { submitAssessmentAction } from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  CRITERIA,
  RECOMMENDATIONS,
  type Criterion,
  type InternalRank,
  type InterviewAssessment,
  type InterviewScoring,
  type Recommendation,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { weightedScore } from './scoring';

const RANK_STYLE: Record<InternalRank, string> = {
  NOT_QUALIFIED: 'bg-danger/10 text-danger',
  CERTIFIED: 'bg-green-tint text-green-strong',
  ADVANCED: 'bg-green text-on-green',
  EXPERT: 'bg-gold text-ink-1',
};

/** Where the score falls against the rank thresholds. */
function ScoreScale({ score, scoring }: { score: number; scoring: InterviewScoring }) {
  const t = useTranslations('enums.rankInternal');
  const { certified, advanced, expert } = scoring.thresholds;
  const marks = [
    { at: certified, label: t('CERTIFIED') },
    { at: advanced, label: t('ADVANCED') },
    { at: expert, label: t('EXPERT') },
  ];
  return (
    <div aria-hidden="true" className="relative pt-1 pb-6">
      <div className="h-2 overflow-hidden rounded-full bg-paper-sunken">
        <div
          className="h-full rounded-full bg-green transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${Math.min(100, score)}%` }}
        />
      </div>
      {marks.map((mark) => (
        <span
          key={mark.label}
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center rtl:translate-x-1/2"
          style={{ insetInlineStart: `${mark.at}%` }}
        >
          <span className="h-4 w-px bg-ink-3" />
          <span className="mt-0.5 text-[0.6875rem] whitespace-nowrap text-ink-3">{mark.label}</span>
        </span>
      ))}
    </div>
  );
}

const EMPTY_SCORES = Object.fromEntries(CRITERIA.map((criterion) => [criterion, 0])) as Record<
  Criterion,
  number
>;

/** The interviewer scores seven weighted criteria; score and rank update as they type (PRD §6). */
export function AssessmentForm({
  interviewId,
  scoring,
}: {
  interviewId: string;
  scoring: InterviewScoring;
}) {
  const t = useTranslations('review.assessment');
  const tCriterion = useTranslations('review.criterion');
  const tRank = useTranslations('enums.rankInternal');
  const tRecommendation = useTranslations('enums.recommendation');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [scores, setScores] = useState<Record<Criterion, number>>(EMPTY_SCORES);
  const [safeguarding, setSafeguarding] = useState(false);
  const [critical, setCritical] = useState(false);
  const [criticalNote, setCriticalNote] = useState('');
  const [recommendation, setRecommendation] = useState<Recommendation | ''>('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'critical' | 'recommendation', string>>>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const { score, rank } = weightedScore(scores, scoring);
  const blocked = critical || !safeguarding || rank === 'NOT_QUALIFIED';

  const setScore = (criterion: Criterion, raw: string) => {
    const value = Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
    setScores((current) => ({ ...current, [criterion]: value }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (critical && criticalNote.trim().length < 3) found.critical = t('errorCriticalNote');
    if (!recommendation) found.recommendation = t('errorRecommendation');
    setErrors(found);
    if (Object.keys(found).length > 0 || !recommendation) {
      document
        .getElementById(found.critical ? 'assessment-critical-note' : 'assessment-recommendation')
        ?.focus();
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await submitAssessmentAction({
        id: interviewId,
        ...scores,
        safeguardingPassed: safeguarding,
        criticalFailure: critical,
        ...(critical ? { criticalFailureNote: criticalNote.trim() } : {}),
        recommendation,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('submitted'));
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-lg rounded-xl border border-rule bg-paper-raised p-md xl:grid-cols-[minmax(0,1fr)_16rem]"
    >
      <div className="space-y-md">
        <h4 className="text-body font-medium text-ink-1">{t('title')}</h4>
        <ul className="space-y-sm">
          {CRITERIA.map((criterion) => {
            const weight = scoring.weights[criterion];
            return (
              <li
                key={criterion}
                className="grid items-center gap-x-sm gap-y-1 sm:grid-cols-[10rem_minmax(0,1fr)_4.5rem]"
              >
                <label htmlFor={`score-${criterion}`} className="text-body-sm text-ink-1">
                  {tCriterion(criterion)}
                  <span className="ms-1 tabular text-ink-3">({t('weight', { weight })})</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={scores[criterion]}
                  onChange={(e) => setScore(criterion, e.target.value)}
                  aria-label={t('sliderLabel', { criterion: tCriterion(criterion) })}
                  className="h-11 w-full cursor-pointer accent-[var(--color-green)]"
                />
                <input
                  id={`score-${criterion}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={scores[criterion]}
                  onChange={(e) => setScore(criterion, e.target.value)}
                  className="h-11 w-full rounded-md border border-input bg-transparent px-2 text-center tabular text-body-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                />
              </li>
            );
          })}
        </ul>
        <div className="space-y-sm border-t border-rule pt-md">
          <div className="flex gap-sm">
            <Checkbox
              id="assessment-safeguarding"
              checked={safeguarding}
              onCheckedChange={(value) => setSafeguarding(value === true)}
              className="mt-1 size-5"
            />
            <label htmlFor="assessment-safeguarding" className="text-body-sm text-ink-1">
              {t('safeguarding')}
            </label>
          </div>
          <div className="flex gap-sm">
            <Checkbox
              id="assessment-critical"
              checked={critical}
              onCheckedChange={(value) => setCritical(value === true)}
              className="mt-1 size-5"
            />
            <label htmlFor="assessment-critical" className="text-body-sm text-ink-1">
              {t('critical')}
            </label>
          </div>
          {critical && (
            <Field id="assessment-critical-note" label={t('criticalNote')} error={errors.critical}>
              <Textarea
                id="assessment-critical-note"
                dir="auto"
                rows={3}
                maxLength={2000}
                value={criticalNote}
                onChange={(e) => setCriticalNote(e.target.value)}
                aria-invalid={errors.critical ? true : undefined}
                aria-describedby={describedBy('assessment-critical-note', {
                  error: errors.critical,
                })}
              />
            </Field>
          )}
        </div>
        <fieldset
          aria-describedby={errors.recommendation ? 'assessment-recommendation-error' : undefined}
          className="space-y-1.5"
        >
          <legend className="mb-1.5 text-body-sm font-medium text-ink-2">
            {t('recommendation')}
          </legend>
          <div className="flex flex-wrap gap-xs">
            {RECOMMENDATIONS.map((option, index) => (
              <label
                key={option}
                className={cn(
                  'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-body-sm transition-colors',
                  'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                  recommendation === option
                    ? option === 'REJECT'
                      ? 'border-danger bg-danger/10 text-danger'
                      : 'border-green bg-green-tint text-green-strong'
                    : 'border-rule-strong text-ink-2',
                )}
              >
                <input
                  id={index === 0 ? 'assessment-recommendation' : undefined}
                  type="radio"
                  name={`recommendation-${interviewId}`}
                  value={option}
                  checked={recommendation === option}
                  onChange={() => setRecommendation(option)}
                  className="sr-only"
                />
                {tRecommendation(option)}
              </label>
            ))}
          </div>
          {errors.recommendation && (
            <p id="assessment-recommendation-error" className="text-body-sm text-danger">
              {errors.recommendation}
            </p>
          )}
        </fieldset>
        <Field id="assessment-notes" label={t('notes')}>
          <Textarea
            id="assessment-notes"
            dir="auto"
            rows={3}
            maxLength={4000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </div>
      <aside className="space-y-sm xl:sticky xl:top-lg xl:self-start">
        <div className="rounded-xl bg-paper p-md" aria-live="polite">
          <p className="label-caps text-ink-3">{t('liveScore')}</p>
          <p className="mt-xs headline tabular text-h1 leading-tight text-ink-1">
            {format.number(score, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            <span className="text-body text-ink-3"> / 100</span>
          </p>
          <p className="mt-sm">
            <span
              className={cn(
                'inline-flex min-h-7 items-center rounded-full px-3 text-body-sm font-medium',
                RANK_STYLE[rank],
              )}
            >
              {t('rankPreview', { rank: tRank(rank) })}
            </span>
          </p>
          <div className="mt-md">
            <ScoreScale score={score} scoring={scoring} />
          </div>
        </div>
        {blocked && (
          <p className="flex gap-sm rounded-xl border border-warn/40 bg-warn/10 p-sm text-body-sm text-ink-1">
            <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warn" />
            {t('blocked')}
          </p>
        )}
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t('submitting') : t('submit')}
        </Button>
      </aside>
    </form>
  );
}

/** A recorded assessment: per-criterion scores against their weights, total, rank and flags. */
export function AssessmentSummary({
  assessment,
  scoring,
}: {
  assessment: InterviewAssessment;
  scoring: InterviewScoring;
}) {
  const t = useTranslations('review.assessment');
  const tCriterion = useTranslations('review.criterion');
  const tRank = useTranslations('enums.rankInternal');
  const tRecommendation = useTranslations('enums.recommendation');
  const format = useFormatter();
  return (
    <div className="space-y-sm rounded-xl bg-paper-raised p-md">
      <div className="flex flex-wrap items-baseline justify-between gap-sm">
        <p className="headline tabular text-h3 text-ink-1">
          {format.number(assessment.score, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          <span className="text-body text-ink-3"> / 100</span>
        </p>
        <span
          className={cn(
            'inline-flex min-h-7 items-center rounded-full px-3 text-body-sm font-medium',
            RANK_STYLE[assessment.rank],
          )}
        >
          {tRank(assessment.rank)}
        </span>
      </div>
      <dl className="grid gap-x-md gap-y-1 text-body-sm sm:grid-cols-2">
        {CRITERIA.map((criterion) => (
          <div key={criterion} className="flex justify-between gap-sm">
            <dt className="text-ink-3">
              {tCriterion(criterion)}{' '}
              <span className="tabular">
                ({t('weight', { weight: scoring.weights[criterion] })})
              </span>
            </dt>
            <dd className="tabular text-ink-1">{assessment[criterion]}</dd>
          </div>
        ))}
      </dl>
      <ul className="flex flex-wrap gap-xs text-body-sm">
        <li className={assessment.safeguardingPassed ? 'text-ok' : 'text-danger'}>
          {assessment.safeguardingPassed ? t('safeguardingPassed') : t('safeguardingFailed')}
        </li>
        {assessment.criticalFailure && <li className="text-danger">· {t('criticalFailure')}</li>}
        <li className="text-ink-2">
          · {t('recommended', { recommendation: tRecommendation(assessment.recommendation) })}
        </li>
      </ul>
      {assessment.criticalFailureNote && (
        <p dir="auto" className="text-body-sm text-danger">
          {assessment.criticalFailureNote}
        </p>
      )}
      {assessment.notes && (
        <p dir="auto" className="text-body-sm whitespace-pre-line text-ink-2">
          {assessment.notes}
        </p>
      )}
    </div>
  );
}
