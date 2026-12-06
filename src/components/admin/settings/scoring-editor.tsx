'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CRITERIA, type Criterion, type InterviewScoring } from '@/lib/api/types';
import { cn } from '@/lib/utils';

export function scoringSummary(value: InterviewScoring): string {
  const weights = CRITERIA.map((criterion) => value.weights?.[criterion] ?? 0).join('/');
  const { certified, advanced, expert } = value.thresholds ?? {
    certified: 0,
    advanced: 0,
    expert: 0,
  };
  return `${weights} · ${certified}/${advanced}/${expert}`;
}

const THRESHOLDS = ['certified', 'advanced', 'expert'] as const;
const RANK_OF = { certified: 'CERTIFIED', advanced: 'ADVANCED', expert: 'EXPERT' } as const;

/** Interview weights (must total 100) and rising rank thresholds (PRD §6). */
export function ScoringEditor({
  value,
  pending,
  onSave,
}: {
  value: InterviewScoring;
  pending: boolean;
  onSave: (value: InterviewScoring) => void;
}) {
  const t = useTranslations('settings.scoring');
  const tCriterion = useTranslations('review.criterion');
  const tRank = useTranslations('enums.rankInternal');
  const [weights, setWeights] = useState<Record<Criterion, number>>({ ...value.weights });
  const [thresholds, setThresholds] = useState({ ...value.thresholds });
  const total = CRITERIA.reduce((sum, criterion) => sum + (weights[criterion] || 0), 0);
  const rising =
    thresholds.certified < thresholds.advanced && thresholds.advanced < thresholds.expert;
  const valid = total === 100 && rising;
  const dirty = JSON.stringify({ weights, thresholds }) !== JSON.stringify(value);
  const clamp = (raw: string) => Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));

  return (
    <div className="space-y-md">
      <fieldset className="space-y-xs">
        <legend className="mb-xs text-body-sm font-medium text-ink-2">{t('weights')}</legend>
        <div className="grid gap-xs sm:grid-cols-2">
          {CRITERIA.map((criterion) => (
            <label
              key={criterion}
              className="flex items-center justify-between gap-sm text-body-sm text-ink-1"
            >
              {tCriterion(criterion)}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={weights[criterion]}
                onChange={(e) =>
                  setWeights((current) => ({ ...current, [criterion]: clamp(e.target.value) }))
                }
                className="h-11 w-20 rounded-md border border-input bg-transparent px-2 text-center tabular focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              />
            </label>
          ))}
        </div>
        <p
          aria-live="polite"
          className={cn('tabular text-body-sm', total === 100 ? 'text-ok' : 'text-danger')}
        >
          {t('total', { total })}
        </p>
      </fieldset>
      <fieldset className="space-y-xs">
        <legend className="mb-xs text-body-sm font-medium text-ink-2">{t('thresholds')}</legend>
        <div className="grid gap-xs sm:grid-cols-3">
          {THRESHOLDS.map((key) => (
            <label key={key} className="flex flex-col gap-1 text-body-sm text-ink-1">
              {tRank(RANK_OF[key])}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={thresholds[key]}
                onChange={(e) =>
                  setThresholds((current) => ({ ...current, [key]: clamp(e.target.value) }))
                }
                className="h-11 w-full rounded-md border border-input bg-transparent px-2 text-center tabular focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              />
            </label>
          ))}
        </div>
        {!rising && <p className="text-body-sm text-danger">{t('errorRising')}</p>}
        <p className="text-body-sm text-ink-3">{t('below', { certified: thresholds.certified })}</p>
      </fieldset>
      {dirty && (
        <Button
          type="button"
          disabled={pending || !valid}
          onClick={() => onSave({ weights, thresholds })}
        >
          {pending ? t('saving') : t('save')}
        </Button>
      )}
    </div>
  );
}
