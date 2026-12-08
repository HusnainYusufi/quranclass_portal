import { CircleAlertIcon, ClockIcon, LifeBuoyIcon, ReceiptTextIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { withdrawCancellationAction } from '@/app/[locale]/app/(learner)/bookings/actions';
import { PageHeader } from '@/components/app/page-header';
import { AcceptAgreement } from '@/components/learner/accept-agreement';
import { requireLearner } from '@/components/learner/access';
import { ActionButton } from '@/components/learner/action-button';
import { AgreementTerms } from '@/components/learner/agreement-terms';
import { AutoRenewSwitch } from '@/components/learner/auto-renew-switch';
import { WeeklyLines } from '@/components/learner/booking-parts';
import { CancelBookingDialog } from '@/components/learner/cancel-booking-dialog';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { ReviewForm } from '@/components/learner/review-form';
import { reviewDimensionLabels } from '@/components/reports/review-dimensions';
import { dateInZone } from '@/components/learner/zoned-format';
import { ScheduleChangePanel } from '@/components/scheduling/schedule-change-panel';
import {
  BookingStatusPill,
  CancellationStatusPill,
  InvoiceStatusPill,
} from '@/components/learner/status-pill';
import { Timeline, type TimelineStep } from '@/components/learner/timeline';
import { ButtonLink } from '@/components/ui/button-link';
import { UstadPhoto } from '@/components/ustad/ustad-photo';
import { Link } from '@/i18n/navigation';
import {
  getAgreement,
  getBooking,
  type AgreementView,
  type BookingDetailView,
} from '@/lib/api/bookings';
import { ApiProblemError, isNotFound } from '@/lib/api/errors';
import { getOwnReview, type OwnReview } from '@/lib/api/reviews';
import { listScheduleChanges, type ScheduleChange } from '@/lib/api/scheduling';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.booking');
  return { title: t('metaTitle') };
}

type ReviewState = { kind: 'none' } | { kind: 'mine'; review: OwnReview } | { kind: 'off' };

async function loadReview(booking: BookingDetailView): Promise<ReviewState> {
  if (booking.sessions.completed < 1 || booking.myRole === 'USTAD' || booking.myRole === 'STAFF') {
    return { kind: 'off' };
  }
  try {
    return { kind: 'mine', review: await getOwnReview(booking.id) };
  } catch (error) {
    // 404 reviews-disabled: the feature is switched off, so no review form.
    if (error instanceof ApiProblemError && error.problem.code === 'reviews-disabled') {
      return { kind: 'off' };
    }
    return isNotFound(error) ? { kind: 'none' } : { kind: 'off' };
  }
}

function steps(
  booking: BookingDetailView,
  t: Awaited<ReturnType<typeof getTranslations<'learner.booking'>>>,
  when: (iso: string) => string,
): TimelineStep[] {
  const stopped = booking.status === 'CANCELLED' || booking.status === 'EXPIRED';
  const agreed = Boolean(booking.agreement?.payerAcceptedAt);
  const paid = booking.periods.some((p) => p.status === 'PAID');
  const confirmed = Boolean(booking.confirmedAt);
  const list: TimelineStep[] = [
    { label: t('stepRequested'), state: 'done', detail: when(booking.createdAt) },
    { label: t('stepAccepted'), state: 'done' },
    {
      label: t('stepAgreement'),
      state: agreed ? 'done' : stopped ? 'todo' : 'current',
      detail: booking.agreement?.payerAcceptedAt ? when(booking.agreement.payerAcceptedAt) : null,
    },
    {
      label: booking.nextAction === 'AWAIT_VERIFICATION' ? t('stepVerifying') : t('stepPaid'),
      state: paid ? 'done' : agreed && !stopped ? 'current' : 'todo',
    },
    {
      label: t('stepConfirmed'),
      state: confirmed ? 'done' : 'todo',
      detail: booking.confirmedAt ? when(booking.confirmedAt) : null,
    },
  ];
  if (stopped) {
    list.push({
      label: booking.status === 'CANCELLED' ? t('stepCancelled') : t('stepExpired'),
      state: 'stopped',
      detail: booking.cancelledAt ? when(booking.cancelledAt) : null,
    });
  } else if (booking.status === 'COMPLETED') {
    list.push({ label: t('stepCompleted'), state: 'done' });
  }
  return list;
}

async function BookingDetail({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireLearner();
  const t = await getTranslations('learner.booking');
  const tEnums = await getTranslations('enums');
  const locale = await getLocale();
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);

  let booking: BookingDetailView;
  try {
    booking = await getBooking(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  const [agreement, review, changes] = await Promise.all([
    booking.agreement ? getAgreement(id).catch((): AgreementView | null => null) : null,
    loadReview(booking),
    booking.type === 'MONTHLY'
      ? listScheduleChanges(id).catch((): ScheduleChange[] => [])
      : ([] as ScheduleChange[]),
  ]);
  const tScheduling = await getTranslations('scheduling.changes');

  const payer = booking.myRole === 'PAYER';
  const name =
    locale === 'ur' && booking.package.nameUr ? booking.package.nameUr : booking.package.name;
  const due = booking.periods.find(
    (p) => p.invoice && (p.invoice.status === 'UNPAID' || p.invoice.status === 'OVERDUE'),
  )?.invoice;
  // The payer or the learner may ask to cancel (PRD §20); the platform reviews it.
  const cancellable =
    (payer || booking.myRole === 'LEARNER') &&
    !booking.pendingCancellation &&
    ['AWAITING_PAYMENT', 'CONFIRMED', 'PAST_DUE'].includes(booking.status);
  const paid = booking.periods.some((p) => p.status === 'PAID');

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={name}
        actions={<BookingStatusPill status={booking.status} />}
      />
      <div className="space-y-lg">
        {booking.nextAction && (
          <div className="flex flex-wrap items-center justify-between gap-md rounded-xl border border-gold/50 bg-gold-tint p-md">
            <div className="flex gap-sm">
              {booking.nextAction === 'AWAIT_VERIFICATION' ? (
                <ClockIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-gold-ink" />
              ) : (
                <CircleAlertIcon
                  aria-hidden="true"
                  className="mt-1 size-5 shrink-0 text-gold-ink"
                />
              )}
              <div className="space-y-0.5">
                <p className="text-body font-medium text-ink-1">
                  {payer ? t(`next.${booking.nextAction}`) : t('next.guardian')}
                </p>
                <p className="text-body-sm text-ink-2">
                  {booking.nextAction === 'PAY' && due
                    ? t('next.payBody', {
                        number: due.number,
                        amount: z.money(due.totalMinor),
                        time: z.dateTime(booking.holdExpiresAt ?? due.dueAt),
                      })
                    : t(`next.${booking.nextAction}Body`)}
                </p>
              </div>
            </div>
            {payer && booking.nextAction === 'ACCEPT_AGREEMENT' && (
              <ButtonLink href="#agreement">{t('next.readAgreement')}</ButtonLink>
            )}
            {payer && booking.nextAction === 'PAY' && due && (
              <ButtonLink href={`/app/invoices/${due.id}`}>
                <ReceiptTextIcon aria-hidden="true" />
                {t('next.payNow')}
              </ButtonLink>
            )}
          </div>
        )}

        <div className="rounded-xl border border-rule bg-paper-raised p-md">
          <Timeline steps={steps(booking, t, z.dateTime)} label={t('journey')} />
        </div>

        <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-md">
            <Section
              title={t('schedule')}
              action={
                <ButtonLink href="/app/classes" variant="link" size="sm">
                  {t('seeClasses')}
                </ButtonLink>
              }
            >
              <div className="grid gap-md sm:grid-cols-2">
                <dl className="space-y-xs text-body-sm">
                  <div>
                    <dt className="text-ink-3">{t('learner')}</dt>
                    <dd className="text-ink-1" dir="auto">
                      {booking.student.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-3">{t('course')}</dt>
                    <dd className="text-ink-1">
                      {tEnums(`specialization.${booking.specialization}`)} ·{' '}
                      {tEnums(`level.${booking.level}`)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-3">{t('when')}</dt>
                    <dd className="text-ink-1">
                      {booking.type === 'MONTHLY' ? (
                        <WeeklyLines
                          slots={booking.weeklySlots}
                          timezone={booking.timezone}
                          viewerTimezone={zone}
                        />
                      ) : (
                        t('startsOn', { date: z.calendar(booking.startDate) })
                      )}
                    </dd>
                  </div>
                  {booking.sessions.nextStartsAt && (
                    <div>
                      <dt className="text-ink-3">{t('nextClass')}</dt>
                      <dd className="text-ink-1">{z.dateTime(booking.sessions.nextStartsAt)}</dd>
                    </div>
                  )}
                </dl>
                <ul className="grid grid-cols-2 gap-px self-start overflow-hidden rounded-lg border border-rule bg-rule text-center">
                  {(['upcoming', 'completed', 'missed', 'cancelled'] as const).map((key) => (
                    <li key={key} className="bg-paper-raised px-sm py-sm">
                      <span className="block headline tabular text-h3">
                        {booking.sessions[key]}
                      </span>
                      <span className="block text-label text-ink-3">{t(`count.${key}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Section>

            {booking.type === 'MONTHLY' &&
              (booking.status === 'CONFIRMED' || changes.length > 0) && (
                <Section id="weekly-times" title={tScheduling('title')}>
                  <ScheduleChangePanel
                    bookingId={booking.id}
                    bookingTimezone={booking.timezone}
                    viewerTimezone={zone}
                    sessionsPerWeek={booking.sessionsPerWeek}
                    currentSlots={booking.weeklySlots}
                    changes={changes}
                    canPropose={booking.status === 'CONFIRMED'}
                    today={dateInZone(new Date(), booking.timezone)}
                  />
                </Section>
              )}

            {booking.periods.length > 0 && (
              <Section title={t('payments')}>
                <ul className="divide-y divide-rule">
                  {booking.periods.map((period) => (
                    <li
                      key={period.id}
                      className="flex flex-wrap items-center justify-between gap-sm py-sm first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <p className="text-body-sm text-ink-1">
                          {t('period', {
                            n: period.sequence,
                            from: z.calendar(period.startsOn),
                            to: z.calendar(period.endsOn),
                          })}
                        </p>
                        <p className="tabular text-body-sm text-ink-3">
                          {t('periodClasses', { count: period.sessionCount })} ·{' '}
                          {z.money(
                            period.invoice?.totalMinor ?? period.priceMinor,
                            period.currency,
                          )}
                        </p>
                      </div>
                      {period.invoice && (
                        <Link
                          href={`/app/invoices/${period.invoice.id}`}
                          className="flex items-center gap-sm rounded-md text-body-sm text-green underline-offset-4 hover:underline"
                        >
                          <span className="tabular" dir="ltr">
                            {period.invoice.number}
                          </span>
                          <InvoiceStatusPill status={period.invoice.status} />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {agreement && (
              <Section
                id="agreement"
                title={t('agreement')}
                action={
                  agreement.needsMyAcceptance ? null : (
                    <span className="text-body-sm text-ink-3">
                      {booking.agreement?.payerAcceptedAt
                        ? t('agreementAccepted', {
                            time: z.dateTime(booking.agreement.payerAcceptedAt),
                          })
                        : t('agreementPending')}
                    </span>
                  )
                }
              >
                {agreement.needsMyAcceptance ? (
                  <div className="space-y-md">
                    <AgreementTerms agreement={agreement} viewerTimezone={zone} />
                    <div className="border-t border-rule pt-md">
                      <AcceptAgreement bookingId={booking.id} />
                    </div>
                  </div>
                ) : (
                  <details className="group">
                    <summary className="cursor-pointer rounded-sm text-body-sm text-green underline-offset-4 hover:underline">
                      {t('readTerms')}
                    </summary>
                    <div className="pt-md">
                      <AgreementTerms agreement={agreement} viewerTimezone={zone} />
                    </div>
                  </details>
                )}
              </Section>
            )}

            {review.kind !== 'off' && (
              <Section title={t('review')}>
                <ReviewForm
                  bookingId={booking.id}
                  teacherName={booking.teacher.displayName}
                  existing={
                    review.kind === 'mine'
                      ? {
                          rating: review.review.rating,
                          comment: review.review.comment,
                          hidden: review.review.status === 'HIDDEN',
                          dimensions: review.review.dimensions,
                        }
                      : null
                  }
                  dimensionLabels={await reviewDimensionLabels()}
                />
              </Section>
            )}
          </div>

          <aside className="space-y-md">
            <Section title={t('ustad')}>
              <Link
                href={`/ustads/${booking.teacher.id}`}
                className="flex items-center gap-sm rounded-md hover:text-green"
              >
                <UstadPhoto
                  name={booking.teacher.displayName}
                  photoUrl={booking.teacher.photoUrl}
                  className="size-12"
                />
                <span className="text-body font-medium">{booking.teacher.displayName}</span>
              </Link>
            </Section>

            {payer &&
              booking.type === 'MONTHLY' &&
              ['CONFIRMED', 'PAST_DUE', 'AWAITING_PAYMENT'].includes(booking.status) && (
                <Section title={t('renewal')}>
                  <AutoRenewSwitch bookingId={booking.id} enabled={booking.autoRenew} />
                </Section>
              )}

            {booking.pendingCancellation && (
              <Section title={t('cancellation')}>
                <div className="space-y-sm">
                  <div className="flex flex-wrap items-center gap-sm">
                    <CancellationStatusPill status={booking.pendingCancellation.status} />
                    <span className="text-body-sm text-ink-3">
                      {t(`cancelReason.${booking.pendingCancellation.reasonCategory}`)}
                    </span>
                  </div>
                  <p className="text-body-sm text-ink-2">{t('cancellationPending')}</p>
                  {payer && (
                    <ActionButton
                      action={withdrawCancellationAction.bind(null, booking.pendingCancellation.id)}
                      done={t('cancellationWithdrawn')}
                      size="sm"
                    >
                      {t('withdrawCancellation')}
                    </ActionButton>
                  )}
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
                  {cancellable && <CancelBookingDialog bookingId={booking.id} paid={paid} />}
                </div>
              </div>
            </Section>
          </aside>
        </div>
      </div>
    </>
  );
}

export default function BookingPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <BookingDetail params={params} />
    </Suspense>
  );
}
