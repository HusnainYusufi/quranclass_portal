'use client';

import { CalendarPlusIcon, ExternalLinkIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  cancelInterviewAction,
  scheduleInterviewAction,
} from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  INTERVIEW_MODES,
  type Interview,
  type InterviewMode,
  type InterviewScoring,
} from '@/lib/api/types';
import { zonedLocalToIso } from '@/lib/time';
import { cn } from '@/lib/utils';
import { AssessmentForm, AssessmentSummary } from './assessment';
import { ReasonDialog } from './reason-dialog';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DURATIONS = [30, 45, 60, 90] as const;

interface ScheduleProps {
  applicationId: string;
  viewerId: string;
  reviewerId: string | null;
  timeZone: string;
}

/**
 * Books an interview. Until a staff directory API exists, the interviewer is
 * picked by user ID, with shortcuts for the viewer and the assigned reviewer.
 */
export function ScheduleInterview({
  applicationId,
  viewerId,
  reviewerId,
  timeZone,
}: ScheduleProps) {
  const t = useTranslations('review.schedule');
  const tMode = useTranslations('enums.interviewMode');
  const problem = useProblemMessage();
  const [interviewerId, setInterviewerId] = useState(viewerId);
  const [when, setWhen] = useState('');
  const [duration, setDuration] = useState<number>(45);
  const [mode, setMode] = useState<InterviewMode>('IN_PLATFORM');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'interviewer' | 'when' | 'url', string>>>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const scheduledAt = zonedLocalToIso(when, timeZone);
    if (!UUID.test(interviewerId.trim())) found.interviewer = t('errorInterviewer');
    if (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now()) found.when = t('errorWhen');
    if (mode === 'EXTERNAL_LINK' && !/^https:\/\/\S+$/.test(meetingUrl.trim()))
      found.url = t('errorUrl');
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first || !scheduledAt) {
      document.getElementById(`schedule-${first}`)?.focus();
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await scheduleInterviewAction({
        applicationId,
        interviewerId: interviewerId.trim(),
        scheduledAt,
        durationMinutes: duration,
        mode,
        ...(mode === 'EXTERNAL_LINK' ? { meetingUrl: meetingUrl.trim() } : {}),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('scheduled'));
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-md rounded-xl border border-rule bg-paper p-md"
    >
      <h3 className="flex items-center gap-sm text-body font-medium text-ink-1">
        <CalendarPlusIcon aria-hidden="true" className="size-4 text-green" />
        {t('title')}
      </h3>
      <Field
        id="schedule-interviewer"
        label={t('interviewer')}
        hint={t('interviewerHint')}
        error={errors.interviewer}
      >
        <Input
          id="schedule-interviewer"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          className="font-mono text-sm"
          value={interviewerId}
          onChange={(e) => setInterviewerId(e.target.value)}
          aria-invalid={errors.interviewer ? true : undefined}
          aria-describedby={describedBy('schedule-interviewer', {
            hint: 'hint',
            error: errors.interviewer,
          })}
        />
      </Field>
      <div className="-mt-sm flex flex-wrap gap-xs">
        <Button type="button" variant="ghost" onClick={() => setInterviewerId(viewerId)}>
          {t('assignMe')}
        </Button>
        {reviewerId && reviewerId !== viewerId && (
          <Button type="button" variant="ghost" onClick={() => setInterviewerId(reviewerId)}>
            {t('assignReviewer')}
          </Button>
        )}
      </div>
      <div className="grid gap-md sm:grid-cols-2">
        <Field
          id="schedule-when"
          label={t('when')}
          hint={t('whenHint', { timeZone })}
          error={errors.when}
        >
          <Input
            id="schedule-when"
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            aria-invalid={errors.when ? true : undefined}
            aria-describedby={describedBy('schedule-when', { hint: 'hint', error: errors.when })}
          />
        </Field>
        <Field id="schedule-duration" label={t('duration')}>
          <NativeSelect
            id="schedule-duration"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          >
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {t('minutes', { minutes })}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-body-sm font-medium text-ink-2">{t('mode')}</legend>
        <div className="flex flex-wrap gap-xs">
          {INTERVIEW_MODES.map((option) => (
            <label
              key={option}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-body-sm transition-colors',
                'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                mode === option
                  ? 'border-green bg-green-tint text-green-strong'
                  : 'border-rule-strong text-ink-2',
              )}
            >
              <input
                type="radio"
                name="schedule-mode"
                value={option}
                checked={mode === option}
                onChange={() => setMode(option)}
                className="sr-only"
              />
              {tMode(option)}
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'EXTERNAL_LINK' && (
        <Field id="schedule-url" label={t('meetingUrl')} error={errors.url}>
          <Input
            id="schedule-url"
            type="url"
            dir="ltr"
            placeholder="https://"
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            aria-invalid={errors.url ? true : undefined}
            aria-describedby={describedBy('schedule-url', { error: errors.url })}
          />
        </Field>
      )}
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? t('scheduling') : t('submit')}
        </Button>
      </div>
    </form>
  );
}

interface InterviewCardProps {
  interview: Interview;
  viewerId: string;
  canManage: boolean;
  canApprove: boolean;
  scoring: InterviewScoring;
  timeZone: string;
}

/** One interview: when and how, cancel, and the assessment form or its result. */
export function InterviewCard({
  interview,
  viewerId,
  canManage,
  canApprove,
  scoring,
  timeZone,
}: InterviewCardProps) {
  const t = useTranslations('review.interview');
  const tMode = useTranslations('enums.interviewMode');
  const tStatus = useTranslations('enums.interviewStatus');
  const format = useFormatter();
  const scheduled = interview.status === 'SCHEDULED';
  const mine = interview.interviewerId === viewerId;
  const canAssess = scheduled && (mine || canApprove);

  return (
    <article
      aria-labelledby={`interview-${interview.id}`}
      className={cn(
        'space-y-md rounded-xl border p-md',
        scheduled ? 'border-green/40 bg-green-tint/30' : 'border-rule',
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-sm">
        <div className="space-y-0.5">
          <h3 id={`interview-${interview.id}`} className="text-body font-medium text-ink-1">
            {format.dateTime(new Date(interview.scheduledAt), {
              dateStyle: 'full',
              timeStyle: 'short',
              timeZone,
            })}
          </h3>
          <p className="text-body-sm text-ink-3">
            {t('meta', { minutes: interview.durationMinutes, mode: tMode(interview.mode) })} ·{' '}
            {mine
              ? t('interviewerYou')
              : t('interviewer', { id: interview.interviewerId.slice(0, 8) })}
          </p>
          {interview.meetingUrl && (
            <a
              href={interview.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-body-sm text-green-strong underline underline-offset-4"
            >
              {t('openLink')}
              <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
            </a>
          )}
          {interview.cancelReason && (
            <p className="text-body-sm text-ink-2">
              {t('cancelled', { reason: interview.cancelReason })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-sm">
          <span className="text-body-sm text-ink-2">{tStatus(interview.status)}</span>
          {scheduled && canManage && (
            <ReasonDialog
              trigger={t('cancel')}
              triggerVariant="ghost"
              title={t('cancelTitle')}
              description={t('cancelDescription')}
              label={t('cancelLabel')}
              confirm={t('cancelConfirm')}
              done={t('cancelDone')}
              destructive
              onConfirm={(reason) => cancelInterviewAction({ id: interview.id, reason })}
            />
          )}
        </div>
      </header>
      {interview.assessment && (
        <AssessmentSummary assessment={interview.assessment} scoring={scoring} />
      )}
      {canAssess && <AssessmentForm interviewId={interview.id} scoring={scoring} />}
      {scheduled && !canAssess && <p className="text-body-sm text-ink-3">{t('onlyInterviewer')}</p>}
    </article>
  );
}
