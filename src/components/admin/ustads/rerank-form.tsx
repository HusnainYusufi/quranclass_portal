'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { rerankAction } from '@/app/[locale]/admin/ustads/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { TEACHER_RANKS, type InternalRank, type TeacherRank } from '@/lib/api/types';
import { RERANK_SOURCES, type RerankSource } from '@/lib/api/ustad-lifecycle-shared';
import { cn } from '@/lib/utils';

/**
 * Re-rank after a quality review, or correct a rank (PRD §6). The new rank
 * changes the public badge and rate guidance; existing bookings keep their
 * price. Every change lands in the rank history with its reason.
 */
export function RerankForm({
  teacherId,
  current,
}: {
  teacherId: string;
  current: InternalRank | null;
}) {
  const t = useTranslations('lifecycle.rank');
  const tRank = useTranslations('enums.rankInternal');
  const problem = useProblemMessage();
  const [rank, setRank] = useState<TeacherRank>(
    TEACHER_RANKS.find((r) => r === current) ?? 'CERTIFIED',
  );
  const [source, setSource] = useState<RerankSource>('QUALITY_REVIEW');
  const [score, setScore] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'score' | 'reason', string>>>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const parsedScore = score.trim() === '' ? undefined : Number(score);
    if (parsedScore !== undefined && !(parsedScore >= 0 && parsedScore <= 100)) {
      found.score = t('errorScore');
    }
    if (reason.trim().length < 3) found.reason = t('errorReason');
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`rerank-${first}`)?.focus();
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await rerankAction({
        teacherId,
        rank,
        source,
        reason: reason.trim(),
        ...(parsedScore === undefined ? {} : { score: parsedScore }),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('done', { rank: tRank(rank) }));
      setReason('');
      setScore('');
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-md">
      <div className="grid gap-md sm:grid-cols-2">
        <Field id="rerank-rank" label={t('newRank')}>
          <NativeSelect
            id="rerank-rank"
            value={rank}
            onChange={(e) => setRank(e.target.value as TeacherRank)}
          >
            {TEACHER_RANKS.map((option) => (
              <option key={option} value={option}>
                {tRank(option)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          id="rerank-score"
          label={t('score')}
          hint={t('scoreHint')}
          error={errors.score}
          optionalLabel={t('optional')}
        >
          <Input
            id="rerank-score"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step={0.25}
            dir="ltr"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            aria-invalid={errors.score ? true : undefined}
            aria-describedby={describedBy('rerank-score', { hint: 'hint', error: errors.score })}
          />
        </Field>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-body-sm font-medium text-ink-2">{t('source')}</legend>
        <div className="flex flex-wrap gap-xs">
          {RERANK_SOURCES.map((option) => (
            <label
              key={option}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-body-sm transition-colors',
                'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                source === option
                  ? 'border-green bg-green-tint text-green-strong'
                  : 'border-rule-strong text-ink-2',
              )}
            >
              <input
                type="radio"
                name="rerank-source"
                value={option}
                checked={source === option}
                onChange={() => setSource(option)}
                className="sr-only"
              />
              {t(`sources.${option}`)}
            </label>
          ))}
        </div>
        <p className="text-body-sm text-ink-3">{t(`sourceHint.${source}`)}</p>
      </fieldset>
      <Field id="rerank-reason" label={t('reason')} hint={t('reasonHint')} error={errors.reason}>
        <Textarea
          id="rerank-reason"
          dir="auto"
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={errors.reason ? true : undefined}
          aria-describedby={describedBy('rerank-reason', { hint: 'hint', error: errors.reason })}
        />
      </Field>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? t('saving') : t('submit')}
        </Button>
      </div>
    </form>
  );
}
