import { ArrowLeftIcon, LifeBuoyIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AgreementTerms } from '@/components/learner/agreement-terms';
import { WeeklyLines } from '@/components/learner/booking-parts';
import { CancelBookingDialog } from '@/components/learner/cancel-booking-dialog';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { BookingStatusPill, CancellationStatusPill } from '@/components/learner/status-pill';
import { dateInZone } from '@/components/learner/zoned-format';
import { ScheduleChangePanel } from '@/components/scheduling/schedule-change-panel';
import { StatusPill } from '@/components/teaching/class-list';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import {
  getAgreement,
  getBooking,
  type AgreementView,
  type BookingDetailView,
} from '@/lib/api/bookings';
import { listClasses, type ClassSession } from '@/lib/api/classes';
import { isNotFound } from '@/lib/api/errors';
import { listScheduleChanges, type ScheduleChange } from '@/lib/api/scheduling';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;
/** GET /classes allows 62 days at most. */
const UPCOMING_DAYS = 60;
const ACTIVE = ['AWAITING_PAYMENT', 'CONFIRMED', 'PAST_DUE'];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('scheduling.ustadBooking');
  return { title: t('metaTitle') };
}

const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * One booking from the Ustad's side (PRD §8, §9): who learns and who pays,
 * the agreed terms, upcoming classes, weekly time changes and cancellation.
 */
async function UstadBooking({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('ustad');
  const t = await getTranslations('scheduling.ustadBooking');
  const tEnums = await getTranslations('enums');
  const tStatus = await getTranslations('classEnums.status');
  const tBooking = await getTranslations('learner.booking');
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);

  let booking: BookingDetailView;
  try {
    booking = await getBooking(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  if (booking.myRole !== 'USTAD') notFound();

  const now = new Date();
  const until = new Date(now.getTime() + UPCOMING_DAYS * 86_400_000);
  const [agreement, changes, upcoming] = await Promise.all([
    booking.agreement ? getAgreement(id).catch((): AgreementView | null => null) : null,
    booking.type === 'MONTHLY'
      ? listScheduleChanges(id).catch((): ScheduleChange[] => [])
      : ([] as ScheduleChange[]),
    listClasses(now, until)
      .then((list) => list.filter((session) => session.bookingId === id))
      .catch((): ClassSession[] => []),
  ]);
  const payerRaw = obj(obj(agreement?.terms.parties).payer).fullName;
  const payerName = typeof payerRaw === 'string' && payerRaw ? payerRaw : null;
  const active = ACTIVE.includes(booking.status);
  const paid = booking.periods.some((period) => period.status === 'PAID');
  const canPropose = booking.type === 'MONTHLY' && booking.status === 'CONFIRMED';

  return (
    <>
      <ButtonLink href="/app/ustad/schedule" variant="ghost" size="sm" className="-ms-3 mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
        {t('back')}
      </ButtonLink>
      <header className="mb-xl flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">
            {tEnums(`specialization.${booking.specialization}`)} ·{' '}
            {tEnums(`level.${booking.level}`)}
          </p>
          <h1 className="headline text-h2" dir="auto">
            {booking.student.name}
          </h1>
          <p className="text-body text-ink-2" dir="auto">
            {booking.package.name}
          </p>
        </div>
        <BookingStatusPill status={booking.status} />
      </header>

      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-md">
          <Section
            title={t('schedule')}
            action={
              <ButtonLink href="/app/ustad/schedule?view=month" variant="link" size="sm">
                {t('openCalendar')}
              </ButtonLink>
            }
          >
            <div className="grid gap-md sm:grid-cols-2">
              <dl className="space-y-xs text-body-sm">
                <div>
                  <dt className="text-ink-3">{t('learner')}</dt>
                  <dd className="text-ink-1" dir="auto">
                    <Link
                      href={`/app/ustad/students/${booking.student.id}`}
                      className="rounded-sm text-green underline-offset-4 hover:underline"
                    >
                      {booking.student.name}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-3">{t('payer')}</dt>
                  <dd className="text-ink-1" dir="auto">
                    {payerName ?? t('payerUnknown')}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-3">{t('length')}</dt>
                  <dd className="text-ink-1">{t('minutes', { count: booking.durationMinutes })}</dd>
                </div>
                {booking.type === 'MONTHLY' && (
                  <div>
                    <dt className="text-ink-3">{t('renewal')}</dt>
                    <dd className="text-ink-1">
                      {booking.autoRenew ? t('renews') : t('endsWithPeriod')}
                    </dd>
                  </div>
                )}
              </dl>
              <ul className="grid grid-cols-2 gap-px self-start overflow-hidden rounded-lg border border-rule bg-rule text-center">
                {(['upcoming', 'completed', 'missed', 'cancelled'] as const).map((key) => (
                  <li key={key} className="bg-paper-raised px-sm py-sm">
                    <span className="block headline tabular text-h3">{booking.sessions[key]}</span>
                    <span className="block text-label text-ink-3">{tBooking(`count.${key}`)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Section>

          {booking.type === 'MONTHLY' && (
            <Section title={t('weeklyTimes')}>
              <ScheduleChangePanel
                bookingId={booking.id}
                bookingTimezone={booking.timezone}
                viewerTimezone={zone}
                sessionsPerWeek={booking.sessionsPerWeek}
                currentSlots={booking.weeklySlots}
                changes={changes}
                canPropose={canPropose}
                today={dateInZone(now, booking.timezone)}
              />
            </Section>
          )}

          <Section title={t('upcoming')}>
            {upcoming.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noUpcoming')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {upcoming.map((session) => (
                  <li key={session.id}>
                    <Link
                      href={`/app/ustad/classes/${session.id}`}
                      className="flex flex-wrap items-center justify-between gap-sm rounded-sm py-xs hover:text-green"
                    >
                      <span className="tabular text-body-sm">{z.dateTime(session.startsAt)}</span>
                      <StatusPill status={session.status} label={tStatus(session.status)} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-sm text-body-sm text-ink-3">{t('moveHint')}</p>
          </Section>

          {agreement && (
            <Section
              id="agreement"
              title={t('agreement')}
              action={
                <span className="text-body-sm text-ink-3">
                  {booking.agreement?.payerAcceptedAt
                    ? t('payerAccepted', { time: z.dateTime(booking.agreement.payerAcceptedAt) })
                    : t('payerPending')}
                </span>
              }
            >
              <details className="group">
                <summary className="cursor-pointer rounded-sm text-body-sm text-green underline-offset-4 hover:underline">
                  {t('readTerms')}
                </summary>
                <div className="pt-md">
                  <AgreementTerms agreement={agreement} viewerTimezone={zone} />
                </div>
              </details>
            </Section>
          )}
        </div>

        <aside className="space-y-md">
          {booking.type === 'MONTHLY' && (
            <Section title={t('weeklyNow')}>
              <div className="text-body-sm text-ink-1">
                <WeeklyLines
                  slots={booking.weeklySlots}
                  timezone={booking.timezone}
                  viewerTimezone={zone}
                />
              </div>
            </Section>
          )}
          {booking.pendingCancellation && (
            <Section title={t('cancellation')}>
              <div className="space-y-xs">
                <CancellationStatusPill status={booking.pendingCancellation.status} />
                <p className="text-body-sm text-ink-2">{t('cancellationPending')}</p>
              </div>
            </Section>
          )}
          {booking.status === 'CANCELLED' && booking.cancelReason && (
            <Section title={t('cancellation')}>
              <p className="text-body-sm text-ink-2" dir="auto">
                {booking.cancelReason}
              </p>
            </Section>
          )}
          <Section title={t('help')}>
            <div className="space-y-sm">
              <p className="text-body-sm text-ink-3">{t('helpBody')}</p>
              <div className="flex flex-wrap gap-xs">
                <ButtonLink
                  href={`/app/support/new?booking=${booking.id}`}
                  variant="outline"
                  size="sm"
                >
                  <LifeBuoyIcon aria-hidden="true" />
                  {t('contactSupport')}
                </ButtonLink>
                {active && !booking.pendingCancellation && (
                  <CancelBookingDialog bookingId={booking.id} paid={paid} audience="ustad" />
                )}
              </div>
            </div>
          </Section>
        </aside>
      </div>
    </>
  );
}

export default function UstadBookingPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <UstadBooking params={params} />
    </Suspense>
  );
}
