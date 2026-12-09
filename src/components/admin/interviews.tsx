'use client';

import { CalendarPlusIcon, ExternalLinkIcon, MapPinIcon, VideoIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  cancelInterviewAction,
  markNoShowAction,
  scheduleInterviewAction,
} from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  INTERVIEW_MODES,
  type Interview,
  type InterviewMode,
  type InterviewScoring,
} from '@/lib/api/types';
import type { StaffOption } from '@/lib/api/ustad-lifecycle-shared';
import { zonedLocalToIso } from '@/lib/time';
import { cn } from '@/lib/utils';
import { AssessmentForm, AssessmentSummary } from './assessment';
import { ReasonDialog } from './reason-dialog';

/** Read at submit time, outside render. */
function isFuture(iso: string): boolean {
  return new Date(iso).getTime() > Date.now();
}

const DURATIONS = [30, 45, 60, 90] as const;

interface ScheduleProps {
  applicationId: string;
  viewerId: string;
  viewerName: string;
  reviewerId: string | null;
  /** Active staff with interviews.manage (GET /admin/staff-directory). */
  interviewers: StaffOption[];
  timeZone: string;
}

/**
 * Books an interview. The interviewer is picked from staff who hold
 * interviews.manage; the viewer and the assigned reviewer come first.
 */
export function ScheduleInterview({
  applicationId,
  viewerId,
  viewerName,
  reviewerId,
  interviewers,
  timeZone,
}: ScheduleProps) {
  const t = useTranslations('review.schedule');
  const tDesk = useTranslations('lifecycle.desk');
  const tMode = useTranslations('enums.interviewMode');
  const problem = useProblemMessage();
  const options = [
    ...(interviewers.some((person) => person.id === viewerId)
      ? []
      : [{ id: viewerId, fullName: viewerName, email: null }]),
    ...interviewers,
  ].sort(
    (a, b) =>
      Number(b.id === viewerId) - Number(a.id === viewerId) ||
      Number(b.id === reviewerId) - Number(a.id === reviewerId) ||
      a.fullName.localeCompare(b.fullName),
  );
  const [interviewerId, setInterviewerId] = useState(viewerId);
  const [when, setWhen] = useState('');
  const [duration, setDuration] = useState<number>(45);
  const [mode, setMode] = useState<InterviewMode>('IN_PLATFORM');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [location, setLocation] = useState('');
  const [errors, setErrors] = useState<
    Partial<Record<'interviewer' | 'when' | 'url' | 'location', string>>
  >({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: typeof errors = {};
    const scheduledAt = zonedLocalToIso(when, timeZone);
    if (!options.some((person) => person.id === interviewerId))
      found.interviewer = t('errorInterviewer');
    if (!scheduledAt || !isFuture(scheduledAt)) found.when = t('errorWhen');
    if (mode === 'EXTERNAL_LINK' && !/^https:\/\/\S+$/.test(meetingUrl.trim()))
      found.url = t('errorUrl');
    if (mode === 'IN_PERSON' && location.trim().length < 3) found.location = tDesk('errorLocation');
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
        interviewerId,
        scheduledAt,
        durationMinutes: duration,
        mode,
        ...(mode === 'EXTERNAL_LINK' ? { meetingUrl: meetingUrl.trim() } : {}),
        ...(mode === 'IN_PERSON' ? { location: location.trim() } : {}),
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
        hint={tDesk('interviewerHint')}
        error={errors.interviewer}
      >
        <NativeSelect
          id="schedule-interviewer"
          value={interviewerId}
          onChange={(e) => setInterviewerId(e.target.value)}
          aria-invalid={errors.interviewer ? true : undefined}
          aria-describedby={describedBy('schedule-interviewer', {
            hint: 'hint',
            error: errors.interviewer,
          })}
        >
          {options.map((person) => (
            <option key={person.id} value={person.id}>
              {person.id === viewerId
                ? tDesk('optionYou', { name: person.fullName })
                : person.id === reviewerId
                  ? tDesk('optionReviewer', { name: person.fullName })
                  : person.fullName}
            </option>
          ))}
        </NativeSelect>
      </Field>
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
      {mode === 'IN_PERSON' && (
        <Field
          id="schedule-location"
          label={tDesk('location')}
          hint={tDesk('locationHint')}
          error={errors.location}
        >
          <Input
            id="schedule-location"
            dir="auto"
            maxLength={300}
            autoComplete="off"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            aria-invalid={errors.location ? true : undefined}
            aria-describedby={describedBy('schedule-location', {
              hint: 'hint',
              error: errors.location,
            })}
          />
        </Field>
      )}
      {mode === 'IN_PLATFORM' && (
        <p className="text-body-sm text-ink-3">{tDesk('inPlatformHint')}</p>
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
  /** From the staff directory; null when the interviewer is not listed there. */
  interviewerName: string | null;
  viewerId: string;
  canManage: boolean;
  canApprove: boolean;
  scoring: InterviewScoring;
  timeZone: string;
}

/** One interview: when and how, cancel, and the assessment form or its result. */
export function InterviewCard({
  interview,
  interviewerName,
  viewerId,
  canManage,
  canApprove,
  scoring,
  timeZone,
}: InterviewCardProps) {
  const t = useTranslations('review.interview');
  const tDesk = useTranslations('lifecycle.desk');
  const tMode = useTranslations('enums.interviewMode');
  const tStatus = useTranslations('enums.interviewStatus');
  const format = useFormatter();
  const scheduled = interview.status === 'SCHEDULED';
  const mine = interview.interviewerId === viewerId;
  const canAssess = scheduled && (mine || canApprove);
  const [started] = useState(() => new Date(interview.scheduledAt).getTime() <= Date.now());
  const canMarkNoShow = scheduled && started && (mine || canApprove || canManage);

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
              : interviewerName
                ? tDesk('interviewerNamed', { name: interviewerName })
                : t('interviewer', { id: interview.interviewerId.slice(0, 8) })}
          </p>
          {interview.location && (
            <p dir="auto" className="flex items-start gap-1 text-body-sm text-ink-2">
              <MapPinIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
              {interview.location}
            </p>
          )}
          {scheduled && interview.mode === 'IN_PLATFORM' && (
            <ButtonLink href={`/app/interviews/${interview.id}`} variant="link">
              <VideoIcon aria-hidden="true" />
              {tDesk('openRoom')}
            </ButtonLink>
          )}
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
          {canMarkNoShow && (
            <ReasonDialog
              trigger={tDesk('noShow')}
              triggerVariant="ghost"
              title={tDesk('noShowTitle')}
              description={tDesk('noShowDescription')}
              label={tDesk('noShowNote')}
              confirm={tDesk('noShowConfirm')}
              done={tDesk('noShowDone')}
              optional
              onConfirm={(note) => markNoShowAction({ id: interview.id, note })}
            />
          )}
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
