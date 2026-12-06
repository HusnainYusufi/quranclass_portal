'use client';

import { BadgeCheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { approveTeacherAction } from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { TEACHER_RANKS, type InternalRank, type TeacherRank } from '@/lib/api/types';
import { toMajorInput, toMinor } from '@/lib/format';
import { isBlocker, type Blocker } from './scoring';

interface ApproveFormProps {
  teacherId: string;
  /** The rank the latest assessment produced. */
  scoredRank: InternalRank | null;
  expectedHourlyMinor: number | null;
  expectedMonthlyMinor: number | null;
  /** What still blocks approval, computed from the application. */
  pendingBlockers: Blocker[];
}

/** Final approval: rank (override needs a reason), approved rates in PKR, trial on or off (PRD §6). */
export function ApproveForm({
  teacherId,
  scoredRank,
  expectedHourlyMinor,
  expectedMonthlyMinor,
  pendingBlockers,
}: ApproveFormProps) {
  const t = useTranslations('review.approve');
  const tRank = useTranslations('enums.rankInternal');
  const tBlocker = useTranslations('review.blocker');
  const problem = useProblemMessage();
  const defaultRank: TeacherRank =
    scoredRank && scoredRank !== 'NOT_QUALIFIED' ? scoredRank : 'CERTIFIED';
  const [rank, setRank] = useState<TeacherRank>(defaultRank);
  const [overrideReason, setOverrideReason] = useState('');
  const [hourly, setHourly] = useState(toMajorInput(expectedHourlyMinor));
  const [monthly, setMonthly] = useState(toMajorInput(expectedMonthlyMinor));
  const [offersTrial, setOffersTrial] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<'reason' | 'rates', string>>>({});
  const [error, setError] = useState<string>();
  const [blockers, setBlockers] = useState<Blocker[]>([]);
  const [pending, startTransition] = useTransition();
  const overriding = scoredRank !== null && rank !== scoredRank;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const hourlyMinor = toMinor(hourly);
    const monthlyMinor = toMinor(monthly);
    if (overriding && overrideReason.trim().length < 3) found.reason = t('errorReason');
    if (Number.isNaN(hourlyMinor) || Number.isNaN(monthlyMinor)) found.rates = t('errorRateNumber');
    else if (hourlyMinor === null && monthlyMinor === null) found.rates = t('errorRates');
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(found.reason ? 'approve-reason' : 'approve-hourly')?.focus();
      return;
    }
    setError(undefined);
    setBlockers([]);
    startTransition(async () => {
      const result = await approveTeacherAction({
        teacherId,
        rank,
        ...(overriding ? { rankOverrideReason: overrideReason.trim() } : {}),
        hourlyRateMinor: hourlyMinor,
        monthlyRateMinor: monthlyMinor,
        offersTrial,
      });
      if (!result.ok) {
        const list = result.error.details?.blockers;
        if (result.error.code === 'approval-blocked' && Array.isArray(list)) {
          setBlockers(
            list.filter((item): item is Blocker => typeof item === 'string' && isBlocker(item)),
          );
        }
        setError(problem(result.error));
        return;
      }
      toast.success(t('approved'));
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-md rounded-xl border border-green/40 bg-green-tint/30 p-md"
    >
      <h3 className="flex items-center gap-sm text-body font-medium text-ink-1">
        <BadgeCheckIcon aria-hidden="true" className="size-5 text-green" />
        {t('title')}
      </h3>
      <p className="text-body-sm text-ink-3">
        {scoredRank ? t('scored', { rank: tRank(scoredRank) }) : t('notScored')}
      </p>
      {pendingBlockers.length > 0 && (
        <div className="rounded-lg border border-warn/40 bg-warn/10 p-sm text-body-sm text-ink-1">
          <p className="font-medium">{t('blockedTitle')}</p>
          <ul className="mt-1 list-inside list-disc text-ink-2">
            {pendingBlockers.map((code) => (
              <li key={code}>{tBlocker(code)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-md sm:grid-cols-2">
        <Field id="approve-rank" label={t('rank')}>
          <NativeSelect
            id="approve-rank"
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
        <div className="flex items-end gap-sm pb-2">
          <Checkbox
            id="approve-trial"
            checked={offersTrial}
            onCheckedChange={(value) => setOffersTrial(value === true)}
            className="size-5"
          />
          <label htmlFor="approve-trial" className="text-body-sm text-ink-1">
            {t('offersTrial')}
          </label>
        </div>
      </div>
      {overriding && (
        <Field id="approve-reason" label={t('overrideReason')} error={errors.reason}>
          <Textarea
            id="approve-reason"
            dir="auto"
            rows={3}
            maxLength={1000}
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={describedBy('approve-reason', { error: errors.reason })}
          />
        </Field>
      )}
      <fieldset className="space-y-sm">
        <legend className="text-body-sm font-medium text-ink-2">{t('rates')}</legend>
        <p id="approve-rates-hint" className="text-body-sm text-ink-3">
          {t('ratesHint')}
        </p>
        <div className="grid gap-md sm:grid-cols-2">
          {(
            [
              ['approve-hourly', t('hourly'), hourly, setHourly],
              ['approve-monthly', t('monthly'), monthly, setMonthly],
            ] as const
          ).map(([id, label, value, setValue]) => (
            <Field key={id} id={id} label={label}>
              <div dir="ltr" className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-body-sm text-ink-3"
                >
                  PKR
                </span>
                <Input
                  id={id}
                  inputMode="decimal"
                  className="ps-12 tabular"
                  value={value}
                  onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ''))}
                  aria-invalid={errors.rates ? true : undefined}
                  aria-describedby={
                    errors.rates ? 'approve-rates-hint approve-rates-error' : 'approve-rates-hint'
                  }
                />
              </div>
            </Field>
          ))}
        </div>
        {errors.rates && (
          <p id="approve-rates-error" className="text-body-sm text-danger">
            {errors.rates}
          </p>
        )}
      </fieldset>
      {error && (
        <div role="alert" className="space-y-xs text-body-sm text-danger">
          <p>{error}</p>
          {blockers.length > 0 && (
            <ul className="list-inside list-disc">
              {blockers.map((code) => (
                <li key={code}>{tBlocker(code)}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending || pendingBlockers.length > 0}>
          {pending ? t('approving') : t('submit')}
        </Button>
      </div>
    </form>
  );
}
