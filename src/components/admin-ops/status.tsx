import { useTranslations } from 'next-intl';
import type {
  BookingStatus,
  CancellationStatus,
  PeriodStatus,
  RequestStatus,
} from '@/lib/api/admin-bookings';
import type {
  InvoiceStatus,
  PaymentStatus,
  PayoutStatus,
  RefundStatus,
} from '@/lib/api/admin-finance';
import { cn } from '@/lib/utils';

/**
 * Status pills for finance and bookings. The tone says what the status asks
 * of staff: `act` needs someone now, `wait` is with the customer, `done` is
 * settled, `bad` failed, `off` no longer matters.
 */
export type Tone = 'act' | 'wait' | 'progress' | 'done' | 'bad' | 'off';

const TONE: Record<Tone, string> = {
  act: 'bg-gold-tint text-gold-ink',
  wait: 'bg-paper-sunken text-ink-2',
  progress: 'bg-green-tint text-green-strong',
  done: 'bg-green text-on-green',
  bad: 'bg-danger/10 text-danger',
  off: 'bg-paper-sunken text-ink-3',
};

export function Pill({ tone, children }: { tone: Tone; children: string }) {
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

const PAYMENT: Record<PaymentStatus, Tone> = {
  PENDING_VERIFICATION: 'act',
  APPROVED: 'done',
  REJECTED: 'bad',
};

const INVOICE: Record<InvoiceStatus, Tone> = {
  UNPAID: 'wait',
  PENDING_VERIFICATION: 'act',
  PAID: 'done',
  OVERDUE: 'bad',
  PARTIALLY_REFUNDED: 'progress',
  REFUNDED: 'off',
  DISPUTED: 'bad',
  VOID: 'off',
};

const PAYOUT: Record<PayoutStatus, Tone> = {
  REQUESTED: 'act',
  APPROVED: 'progress',
  PAID: 'done',
  REJECTED: 'bad',
  CANCELLED: 'off',
};

const REFUND: Record<RefundStatus, Tone> = { PENDING: 'act', PAID: 'done', CANCELLED: 'off' };

const BOOKING: Record<BookingStatus, Tone> = {
  AWAITING_PAYMENT: 'wait',
  CONFIRMED: 'done',
  PAST_DUE: 'bad',
  COMPLETED: 'progress',
  CANCELLED: 'off',
  EXPIRED: 'off',
};

const REQUEST: Record<RequestStatus, Tone> = {
  PENDING: 'act',
  ACCEPTED: 'done',
  DECLINED: 'bad',
  EXPIRED: 'off',
  WITHDRAWN: 'off',
};

const CANCELLATION: Record<CancellationStatus, Tone> = {
  PENDING: 'act',
  APPROVED: 'done',
  REJECTED: 'bad',
  WITHDRAWN: 'off',
};

const PERIOD: Record<PeriodStatus, Tone> = {
  PENDING_PAYMENT: 'wait',
  PAID: 'done',
  CANCELLED: 'off',
};

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const t = useTranslations('adminOps.status.payment');
  return <Pill tone={PAYMENT[status]}>{t(status)}</Pill>;
}

export function InvoiceStatusPill({ status }: { status: InvoiceStatus }) {
  const t = useTranslations('adminOps.status.invoice');
  return <Pill tone={INVOICE[status]}>{t(status)}</Pill>;
}

export function PayoutStatusPill({ status }: { status: PayoutStatus }) {
  const t = useTranslations('adminOps.status.payout');
  return <Pill tone={PAYOUT[status]}>{t(status)}</Pill>;
}

export function RefundStatusPill({ status }: { status: RefundStatus }) {
  const t = useTranslations('adminOps.status.refund');
  return <Pill tone={REFUND[status]}>{t(status)}</Pill>;
}

export function BookingStatusPill({ status }: { status: BookingStatus }) {
  const t = useTranslations('adminOps.status.booking');
  return <Pill tone={BOOKING[status]}>{t(status)}</Pill>;
}

export function RequestStatusPill({ status }: { status: RequestStatus }) {
  const t = useTranslations('adminOps.status.request');
  return <Pill tone={REQUEST[status]}>{t(status)}</Pill>;
}

export function CancellationStatusPill({ status }: { status: CancellationStatus }) {
  const t = useTranslations('adminOps.status.cancellation');
  return <Pill tone={CANCELLATION[status]}>{t(status)}</Pill>;
}

export function PeriodStatusPill({ status }: { status: PeriodStatus }) {
  const t = useTranslations('adminOps.status.period');
  return <Pill tone={PERIOD[status]}>{t(status)}</Pill>;
}
