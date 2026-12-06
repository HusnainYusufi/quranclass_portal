import { useTranslations } from 'next-intl';
import type {
  BookingStatus,
  CancellationStatus,
  InvoiceStatus,
  RequestStatus,
  RescheduleStatus,
  SessionStatus,
} from '@/lib/api/bookings';
import type { PaymentStatus } from '@/lib/api/invoices';
import type { CertificateStatus } from '@/lib/api/progress';
import type { TicketStatus } from '@/lib/api/support';
import { cn } from '@/lib/utils';

export type Tone = 'new' | 'progress' | 'waiting' | 'good' | 'bad' | 'muted' | 'live';

const TONE: Record<Tone, string> = {
  new: 'bg-gold-tint text-gold-ink',
  progress: 'bg-green-tint text-green',
  waiting: 'bg-warn/12 text-ink-1',
  good: 'bg-green text-on-green',
  bad: 'bg-danger/10 text-danger',
  muted: 'bg-paper-sunken text-ink-3',
  live: 'bg-ok/15 text-ink-1',
};

export function Pill({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-body-sm font-medium whitespace-nowrap',
        TONE[tone],
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 rotate-45 bg-current opacity-70',
          tone === 'live' && 'animate-pulse bg-ok opacity-100 motion-reduce:animate-none',
        )}
      />
      {children}
    </span>
  );
}

const BOOKING: Record<BookingStatus, Tone> = {
  AWAITING_PAYMENT: 'new',
  CONFIRMED: 'good',
  PAST_DUE: 'bad',
  COMPLETED: 'progress',
  CANCELLED: 'muted',
  EXPIRED: 'muted',
};

const REQUEST: Record<RequestStatus, Tone> = {
  PENDING: 'waiting',
  ACCEPTED: 'good',
  DECLINED: 'bad',
  EXPIRED: 'muted',
  WITHDRAWN: 'muted',
};

const INVOICE: Record<InvoiceStatus, Tone> = {
  UNPAID: 'new',
  PENDING_VERIFICATION: 'waiting',
  PAID: 'good',
  OVERDUE: 'bad',
  PARTIALLY_REFUNDED: 'progress',
  REFUNDED: 'muted',
  DISPUTED: 'bad',
  VOID: 'muted',
};

const PAYMENT: Record<PaymentStatus, Tone> = {
  PENDING_VERIFICATION: 'waiting',
  APPROVED: 'good',
  REJECTED: 'bad',
};

const SESSION: Record<SessionStatus, Tone> = {
  TENTATIVE: 'muted',
  SCHEDULED: 'progress',
  WAITING_FOR_USTAD: 'live',
  WAITING_FOR_STUDENT: 'live',
  IN_PROGRESS: 'live',
  COMPLETED: 'good',
  STUDENT_NO_SHOW: 'bad',
  USTAD_NO_SHOW: 'bad',
  BOTH_ABSENT: 'bad',
  INTERRUPTED: 'waiting',
  RESCHEDULED: 'muted',
  CANCELLED: 'muted',
  UNDER_REVIEW: 'waiting',
};

const RESCHEDULE: Record<RescheduleStatus, Tone> = {
  PENDING: 'waiting',
  ACCEPTED: 'good',
  DECLINED: 'bad',
  CANCELLED: 'muted',
  EXPIRED: 'muted',
};

const CANCELLATION: Record<CancellationStatus, Tone> = {
  PENDING: 'waiting',
  APPROVED: 'good',
  REJECTED: 'bad',
  WITHDRAWN: 'muted',
};

const TICKET: Record<TicketStatus, Tone> = {
  OPEN: 'new',
  IN_PROGRESS: 'progress',
  WAITING_ON_REQUESTER: 'waiting',
  RESOLVED: 'good',
  CLOSED: 'muted',
};

const CERTIFICATE: Record<CertificateStatus, Tone> = {
  PENDING_APPROVAL: 'waiting',
  ISSUED: 'good',
  REJECTED: 'bad',
  REVOKED: 'bad',
};

export function BookingStatusPill({ status }: { status: BookingStatus }) {
  const t = useTranslations('learner.status.booking');
  return <Pill tone={BOOKING[status]}>{t(status)}</Pill>;
}

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  const t = useTranslations('learner.status.request');
  return <Pill tone={REQUEST[status]}>{t(status)}</Pill>;
}

export function InvoiceStatusPill({ status }: { status: InvoiceStatus }) {
  const t = useTranslations('learner.status.invoice');
  return <Pill tone={INVOICE[status]}>{t(status)}</Pill>;
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const t = useTranslations('learner.status.payment');
  return <Pill tone={PAYMENT[status]}>{t(status)}</Pill>;
}

export function SessionStatusPill({ status }: { status: SessionStatus }) {
  const t = useTranslations('learner.status.session');
  return <Pill tone={SESSION[status]}>{t(status)}</Pill>;
}

export function RescheduleStatusPill({ status }: { status: RescheduleStatus }) {
  const t = useTranslations('learner.status.reschedule');
  return <Pill tone={RESCHEDULE[status]}>{t(status)}</Pill>;
}

export function CancellationStatusPill({ status }: { status: CancellationStatus }) {
  const t = useTranslations('learner.status.cancellation');
  return <Pill tone={CANCELLATION[status]}>{t(status)}</Pill>;
}

export function TicketStatusPill({ status }: { status: TicketStatus }) {
  const t = useTranslations('learner.status.ticket');
  return <Pill tone={TICKET[status]}>{t(status)}</Pill>;
}

export function CertificateStatusPill({ status }: { status: CertificateStatus }) {
  const t = useTranslations('learner.status.certificate');
  return <Pill tone={CERTIFICATE[status]}>{t(status)}</Pill>;
}
