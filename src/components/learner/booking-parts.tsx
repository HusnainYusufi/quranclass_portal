import { ChevronRightIcon } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { UstadPhoto } from '@/components/ustad/ustad-photo';
import { Link } from '@/i18n/navigation';
import type { BookingRequestView, BookingSummaryView, WeeklySlot } from '@/lib/api/bookings';
import { BookingStatusPill, RequestStatusPill } from './status-pill';
import { weekdayInstant } from './booking/dates';
import { zoned, zoneLabel } from './zoned-format';

/** Package names come with an Urdu variant from the catalogue. */
export function usePackageName() {
  const locale = useLocale();
  return (pkg: { name: string; nameUr: string | null }) =>
    locale === 'ur' && pkg.nameUr ? pkg.nameUr : pkg.name;
}

/** "Mon, Wed, Fri · 5:30 PM" lines for a weekly pattern, in the zone it was written in. */
export function WeeklyLines({
  slots,
  timezone,
  viewerTimezone,
}: {
  slots: WeeklySlot[];
  timezone: string;
  viewerTimezone: string;
}) {
  const t = useTranslations('learner.common');
  const z = zoned(useFormatter(), timezone);
  return (
    <ul className="space-y-0.5 tabular">
      {slots.map((slot) => (
        <li key={slot.weekday}>
          {z.calendar(weekdayInstant(slot.weekday).toISOString().slice(0, 10), { weekday: 'long' })}{' '}
          · {z.clock(slot.startMinute)}
        </li>
      ))}
      {timezone !== viewerTimezone && (
        <li className="text-ink-3">{t('inZone', { zone: zoneLabel(timezone) })}</li>
      )}
    </ul>
  );
}

function RowShell({
  href,
  teacher,
  title,
  meta,
  status,
  aside,
}: {
  href: string;
  teacher: { displayName: string; photoUrl: string | null };
  title: string;
  meta: string;
  status: ReactNode;
  aside?: string | null;
}) {
  return (
    <Link
      href={href}
      className="group grid grid-cols-[auto_1fr_auto] items-center gap-sm px-sm py-sm transition-colors duration-[250ms] hover:bg-green-tint sm:gap-md sm:px-md"
    >
      <UstadPhoto name={teacher.displayName} photoUrl={teacher.photoUrl} className="size-11" />
      <span className="min-w-0 space-y-0.5">
        <span className="flex flex-wrap items-center gap-x-sm gap-y-1">
          <span className="truncate text-body font-medium text-ink-1">{title}</span>
          {status}
        </span>
        <span className="block truncate text-body-sm text-ink-3" dir="auto">
          {meta}
        </span>
        {aside && <span className="block text-body-sm text-gold-ink">{aside}</span>}
      </span>
      <ChevronRightIcon
        aria-hidden="true"
        className="size-4 text-ink-4 transition-transform duration-[250ms] group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
      />
    </Link>
  );
}

export function BookingRow({
  booking,
  viewerTimezone,
}: {
  booking: BookingSummaryView;
  viewerTimezone: string;
}) {
  const t = useTranslations('learner.bookings');
  const tEnums = useTranslations('enums');
  const name = usePackageName();
  const z = zoned(useFormatter(), viewerTimezone);
  const aside =
    booking.status === 'AWAITING_PAYMENT' && booking.holdExpiresAt
      ? t('payBy', { time: z.dateTime(booking.holdExpiresAt) })
      : booking.status === 'PAST_DUE'
        ? t('pastDue')
        : null;
  return (
    <RowShell
      href={`/app/bookings/${booking.id}`}
      teacher={booking.teacher}
      title={name(booking.package)}
      status={<BookingStatusPill status={booking.status} />}
      meta={t('rowMeta', {
        ustad: booking.teacher.displayName,
        learner: booking.student.name,
        course: tEnums(`specialization.${booking.specialization}`),
      })}
      aside={aside}
    />
  );
}

export function RequestRow({
  request,
  viewerTimezone,
}: {
  request: BookingRequestView;
  viewerTimezone: string;
}) {
  const t = useTranslations('learner.bookings');
  const tEnums = useTranslations('enums');
  const name = usePackageName();
  const z = zoned(useFormatter(), viewerTimezone);
  return (
    <RowShell
      href={`/app/bookings/requests/${request.id}`}
      teacher={request.teacher}
      title={name(request.package)}
      status={<RequestStatusPill status={request.status} />}
      meta={t('rowMeta', {
        ustad: request.teacher.displayName,
        learner: request.student.name,
        course: tEnums(`specialization.${request.specialization}`),
      })}
      aside={
        request.status === 'PENDING' ? t('replyBy', { time: z.dateTime(request.expiresAt) }) : null
      }
    />
  );
}
