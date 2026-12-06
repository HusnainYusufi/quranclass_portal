import { useTranslations } from 'next-intl';
import type { SessionStatus } from '@/lib/api/admin-classes';
import type { ContentStatus } from '@/lib/api/admin-cms';
import type {
  AssessmentStatus,
  CertificateStatus,
  CurriculumStatus,
} from '@/lib/api/admin-learning';
import type { ReviewStatus } from '@/lib/api/admin-reviews';
import type { AccountStatus } from '@/lib/api/admin-staff';
import type { TicketPriority, TicketStatus } from '@/lib/api/admin-support';
import { TonePill, type Tone } from './tone-pill';

const SESSION_TONE: Record<SessionStatus, Tone> = {
  TENTATIVE: 'muted',
  SCHEDULED: 'waiting',
  WAITING_FOR_USTAD: 'new',
  WAITING_FOR_STUDENT: 'new',
  IN_PROGRESS: 'progress',
  COMPLETED: 'good',
  STUDENT_NO_SHOW: 'bad',
  USTAD_NO_SHOW: 'bad',
  BOTH_ABSENT: 'bad',
  INTERRUPTED: 'bad',
  RESCHEDULED: 'muted',
  CANCELLED: 'muted',
  UNDER_REVIEW: 'new',
};

const TICKET_TONE: Record<TicketStatus, Tone> = {
  OPEN: 'new',
  IN_PROGRESS: 'progress',
  WAITING_ON_REQUESTER: 'waiting',
  RESOLVED: 'good',
  CLOSED: 'muted',
};

const PRIORITY_TONE: Record<TicketPriority, Tone> = {
  LOW: 'muted',
  NORMAL: 'waiting',
  HIGH: 'new',
  URGENT: 'alert',
};

const CONTENT_TONE: Record<ContentStatus, Tone> = {
  DRAFT: 'waiting',
  PUBLISHED: 'good',
  ARCHIVED: 'muted',
};

const REVIEW_TONE: Record<ReviewStatus, Tone> = { PUBLISHED: 'good', HIDDEN: 'bad' };

const ACCOUNT_TONE: Record<AccountStatus, Tone> = {
  ACTIVE: 'good',
  SUSPENDED: 'bad',
  DEACTIVATED: 'muted',
};

const CURRICULUM_TONE: Record<CurriculumStatus, Tone> = {
  DRAFT: 'waiting',
  IN_REVIEW: 'new',
  PUBLISHED: 'good',
  ARCHIVED: 'muted',
};

const CERTIFICATE_TONE: Record<CertificateStatus, Tone> = {
  PENDING_APPROVAL: 'new',
  ISSUED: 'good',
  REJECTED: 'bad',
  REVOKED: 'muted',
};

const ASSESSMENT_TONE: Record<AssessmentStatus, Tone> = { DRAFT: 'waiting', SUBMITTED: 'progress' };

export function SessionStatusPill({ status }: { status: SessionStatus }) {
  const t = useTranslations('adminTrust.enums.sessionStatus');
  return <TonePill tone={SESSION_TONE[status]}>{t(status)}</TonePill>;
}

export function TicketStatusPill({ status }: { status: TicketStatus }) {
  const t = useTranslations('adminTrust.enums.ticketStatus');
  return <TonePill tone={TICKET_TONE[status]}>{t(status)}</TonePill>;
}

export function PriorityPill({ priority }: { priority: TicketPriority }) {
  const t = useTranslations('adminTrust.enums.ticketPriority');
  return <TonePill tone={PRIORITY_TONE[priority]}>{t(priority)}</TonePill>;
}

export function ContentStatusPill({ status }: { status: ContentStatus }) {
  const t = useTranslations('adminTrust.enums.contentStatus');
  return <TonePill tone={CONTENT_TONE[status]}>{t(status)}</TonePill>;
}

export function ReviewStatusPill({ status }: { status: ReviewStatus }) {
  const t = useTranslations('adminTrust.enums.reviewStatus');
  return <TonePill tone={REVIEW_TONE[status]}>{t(status)}</TonePill>;
}

export function AccountStatusPill({ status }: { status: AccountStatus }) {
  const t = useTranslations('adminTrust.enums.accountStatus');
  return <TonePill tone={ACCOUNT_TONE[status]}>{t(status)}</TonePill>;
}

export function CurriculumStatusPill({ status }: { status: CurriculumStatus }) {
  const t = useTranslations('adminTrust.enums.curriculumStatus');
  return <TonePill tone={CURRICULUM_TONE[status]}>{t(status)}</TonePill>;
}

export function CertificateStatusPill({ status }: { status: CertificateStatus }) {
  const t = useTranslations('adminTrust.enums.certificateStatus');
  return <TonePill tone={CERTIFICATE_TONE[status]}>{t(status)}</TonePill>;
}

export function AssessmentStatusPill({ status }: { status: AssessmentStatus }) {
  const t = useTranslations('adminTrust.enums.assessmentStatus');
  return <TonePill tone={ASSESSMENT_TONE[status]}>{t(status)}</TonePill>;
}
