import { useTranslations } from 'next-intl';
import type { ApplicationStatus, TeacherStatus } from '@/lib/api/types';
import { cn } from '@/lib/utils';

type Tone = 'new' | 'progress' | 'waiting' | 'good' | 'bad' | 'muted';

const TONE: Record<Tone, string> = {
  new: 'bg-gold-tint text-gold-ink',
  progress: 'bg-green-tint text-green-strong',
  waiting: 'bg-paper-sunken text-ink-2',
  good: 'bg-green text-on-green',
  bad: 'bg-danger/10 text-danger',
  muted: 'bg-paper-sunken text-ink-3',
};

const APPLICATION_TONE: Record<ApplicationStatus, Tone> = {
  DRAFT: 'muted',
  SUBMITTED: 'new',
  UNDER_REVIEW: 'progress',
  DOCUMENTS_REQUIRED: 'waiting',
  INTERVIEW_SCHEDULED: 'progress',
  INTERVIEW_COMPLETED: 'new',
  APPROVED: 'good',
  REJECTED: 'bad',
};

const TEACHER_TONE: Record<TeacherStatus, Tone> = {
  APPLICANT: 'muted',
  PENDING_AGREEMENT: 'new',
  ACTIVE: 'good',
  SUSPENDED: 'bad',
  DEACTIVATED: 'muted',
};

function Pill({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-body-sm font-medium whitespace-nowrap',
        TONE[tone],
      )}
    >
      <span aria-hidden="true" className="size-1.5 rotate-45 bg-current opacity-70" />
      {children}
    </span>
  );
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const t = useTranslations('enums.applicationStatus');
  return <Pill tone={APPLICATION_TONE[status]}>{t(status)}</Pill>;
}

export function TeacherStatusBadge({ status }: { status: TeacherStatus }) {
  const t = useTranslations('enums.teacherStatus');
  return <Pill tone={TEACHER_TONE[status]}>{t(status)}</Pill>;
}
