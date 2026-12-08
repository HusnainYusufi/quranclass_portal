'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { endObservationAction } from '@/app/[locale]/admin/monitoring/[id]/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * The observer's 1–5 rating of the class they watched. It feeds the Ustad's
 * internal quality score (PRD §21), never the marketplace ranking.
 */
export function ObservationEvaluation({ logId }: { logId: string }) {
  const t = useTranslations('observe.evaluation');
  const problem = useProblemMessage();
  const id = useId();
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const result = await endObservationAction({ logId, evaluation: score });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setSaved(true);
      toast.success(t('saved'));
    });

  return (
    <fieldset className="space-y-sm rounded-xl border border-rule p-md">
      <legend className="px-xs text-body-sm font-medium text-ink-1">{t('title')}</legend>
      <p id={`${id}-hint`} className="text-body-sm text-ink-3">
        {t('hint')}
      </p>
      <div className="flex flex-wrap gap-xs" role="radiogroup" aria-describedby={`${id}-hint`}>
        {[1, 2, 3, 4, 5].map((value) => (
          <label
            key={value}
            className={cn(
              'grid size-11 cursor-pointer place-items-center rounded-full border tabular text-body font-medium transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
              score === value
                ? 'border-green bg-green text-on-green'
                : 'border-rule text-ink-2 hover:border-ink-3',
            )}
          >
            <input
              type="radio"
              name={`${id}-score`}
              value={value}
              checked={score === value}
              onChange={() => {
                setScore(value);
                setSaved(false);
              }}
              className="sr-only"
            />
            <span aria-hidden="true">{value}</span>
            <span className="sr-only">{t('scoreLabel', { value })}</span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-sm">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending || score === 0}
          onClick={save}
        >
          {t('save')}
        </Button>
        {saved && (
          <span role="status" className="text-body-sm text-ink-3">
            {t('saved')}
          </span>
        )}
      </div>
    </fieldset>
  );
}
