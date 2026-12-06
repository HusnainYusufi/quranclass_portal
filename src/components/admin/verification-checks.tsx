'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { recordCheckAction } from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  VERIFICATION_RESULTS,
  VERIFICATION_TYPES,
  type VerificationCheck,
  type VerificationResult,
  type VerificationType,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';

interface VerificationChecksProps {
  applicationId: string;
  checks: VerificationCheck[];
  editable: boolean;
  timeZone: string;
}

/** The five checks approval needs (PRD §6). Safeguarding failing blocks approval outright. */
export function VerificationChecks({
  applicationId,
  checks,
  editable,
  timeZone,
}: VerificationChecksProps) {
  const t = useTranslations('review.checks');
  const passed = VERIFICATION_TYPES.filter(
    (type) => checks.find((check) => check.type === type)?.result === 'PASSED',
  ).length;
  return (
    <div className="space-y-sm">
      <p className="text-body-sm text-ink-3">
        {t('passed', { passed, total: VERIFICATION_TYPES.length })}
      </p>
      {!editable && <p className="text-body-sm text-ink-3">{t('notEditable')}</p>}
      <ul className="space-y-sm">
        {VERIFICATION_TYPES.map((type) => (
          <CheckRow
            key={type}
            applicationId={applicationId}
            type={type}
            check={checks.find((check) => check.type === type)}
            editable={editable}
            timeZone={timeZone}
          />
        ))}
      </ul>
    </div>
  );
}

const RESULT_STYLE: Record<VerificationResult, string> = {
  PENDING: 'border-rule-strong text-ink-2',
  PASSED: 'border-green bg-green-tint text-green-strong',
  FAILED: 'border-danger bg-danger/10 text-danger',
};

function CheckRow({
  applicationId,
  type,
  check,
  editable,
  timeZone,
}: {
  applicationId: string;
  type: VerificationType;
  check: VerificationCheck | undefined;
  editable: boolean;
  timeZone: string;
}) {
  const t = useTranslations('review.checks');
  const tType = useTranslations('enums.verificationType');
  const tResult = useTranslations('enums.verificationResult');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [result, setResult] = useState<VerificationResult>(check?.result ?? 'PENDING');
  const [notes, setNotes] = useState(check?.notes ?? '');
  const [pending, startTransition] = useTransition();
  const dirty = result !== (check?.result ?? 'PENDING') || notes !== (check?.notes ?? '');

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const response = await recordCheckAction({
        id: applicationId,
        type,
        result,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      if (!response.ok) toast.error(problem(response.error));
      else toast.success(t('saved', { type: tType(type) }));
    });
  };

  return (
    <li className="rounded-xl border border-rule p-sm">
      <form onSubmit={onSubmit} className="space-y-xs">
        <fieldset disabled={!editable || pending} className="space-y-xs">
          <legend className="text-body-sm font-medium text-ink-1">{tType(type)}</legend>
          <div className="flex flex-wrap gap-xs">
            {VERIFICATION_RESULTS.map((option) => (
              <label
                key={option}
                className={cn(
                  'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-3 text-body-sm transition-colors',
                  'has-[:disabled]:cursor-not-allowed has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                  result === option
                    ? RESULT_STYLE[option]
                    : 'border-rule text-ink-3 hover:border-ink-3',
                )}
              >
                <input
                  type="radio"
                  name={`check-${type}`}
                  value={option}
                  checked={result === option}
                  onChange={() => setResult(option)}
                  className="sr-only"
                />
                {tResult(option)}
              </label>
            ))}
          </div>
          <label className="sr-only" htmlFor={`check-${type}-notes`}>
            {t('notes')}
          </label>
          <Input
            id={`check-${type}-notes`}
            dir="auto"
            placeholder={t('notesPlaceholder')}
            value={notes}
            maxLength={2000}
            onChange={(e) => setNotes(e.target.value)}
          />
        </fieldset>
        <div className="flex items-center justify-between gap-sm">
          <p className="text-body-sm text-ink-3">
            {check?.checkedAt
              ? t('checkedAt', {
                  date: format.dateTime(new Date(check.checkedAt), {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone,
                  }),
                })
              : t('notChecked')}
          </p>
          {editable && dirty && (
            <Button type="submit" disabled={pending}>
              {pending ? t('saving') : t('save')}
            </Button>
          )}
        </div>
      </form>
    </li>
  );
}
