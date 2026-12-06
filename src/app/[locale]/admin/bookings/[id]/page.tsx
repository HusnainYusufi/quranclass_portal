import type { Metadata } from 'next';
import { CircleAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Block, Facts } from '@/components/admin-ops/facts';
import { Money } from '@/components/admin-ops/money';
import { isUuid } from '@/components/admin-ops/page-utils';
import { formatWeeklySlots } from '@/components/admin-ops/schedule';
import {
  BackLink,
  DetailHeader,
  DetailSkeleton,
  NotFoundNotice,
} from '@/components/admin-ops/states';
import {
  BookingStatusPill,
  InvoiceStatusPill,
  PeriodStatusPill,
} from '@/components/admin-ops/status';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { getAdminBooking, type BookingDetail } from '@/lib/api/admin-bookings';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('bookings') };
}

async function load(id: string): Promise<BookingDetail | null> {
  if (!isUuid(id)) return null;
  try {
    return await getAdminBooking(id);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/** One booking: schedule, classes, billing periods and the agreement (PRD §8, §9, §20). */
async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('bookings.manage')) return <Forbidden title={tAdmin('bookings')} />;
  const t = await getTranslations('adminOps.bookings');
  const tCommon = await getTranslations('adminOps.common');
  const tType = await getTranslations('adminOps.bookingType');
  const tReason = await getTranslations('adminOps.cancellationReason');
  const tNext = await getTranslations('adminOps.nextAction');
  const tSpec = await getTranslations('enums.specialization');
  const tLevel = await getTranslations('enums.level');
  const format = await getFormatter();
  const { id } = await params;
  const booking = await load(id);
  if (!booking) return <NotFoundNotice backHref="/admin/bookings" backLabel={t('backToList')} />;

  const tz = viewer.me.timezone;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone: tz });
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const canSeeInvoices = viewer.can('payments.verify');
  const s = booking.sessions;
  const sessionCounts = [
    { label: t('upcoming'), value: s.upcoming },
    { label: t('completed'), value: s.completed },
    { label: t('missed'), value: s.missed },
    { label: t('cancelled'), value: s.cancelled },
    { label: t('tentative'), value: s.tentative },
  ];

  return (
    <>
      <BackLink href="/admin/bookings">{t('backToList')}</BackLink>
      <DetailHeader
        eyebrow={`${tAdmin('bookings')} · ${tType(booking.type)}`}
        title={t('detailTitle', {
          student: booking.student.name,
          teacher: booking.teacher.displayName,
        })}
        meta={
          <>
            <BookingStatusPill status={booking.status} />
            <span>{tSpec(booking.specialization)}</span>
            <span aria-hidden="true">·</span>
            <span>{booking.package.name}</span>
          </>
        }
        actions={
          canSeeInvoices ? (
            <ButtonLink
              href={{ pathname: '/admin/payments/invoices', query: { bookingId: booking.id } }}
              variant="outline"
            >
              {t('viewInvoices')}
            </ButtonLink>
          ) : undefined
        }
      />

      {booking.pendingCancellation && (
        <div
          role="status"
          className="mb-md flex flex-wrap items-center justify-between gap-sm rounded-2xl border border-gold/50 bg-gold-tint p-md"
        >
          <p className="flex items-start gap-sm text-body-sm text-ink-1">
            <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
            {t('pendingCancellation', {
              reason: tReason(booking.pendingCancellation.reasonCategory),
            })}
          </p>
          <ButtonLink
            href={`/admin/bookings/cancellations/${booking.pendingCancellation.id}`}
            variant="default"
          >
            {t('reviewCancellation')}
          </ButtonLink>
        </div>
      )}

      {booking.nextAction && (
        <p className="mb-md text-body-sm text-ink-2">
          <span className="text-ink-3">{t('waitingOn')}:</span> {tNext(booking.nextAction)}
        </p>
      )}

      <div className="grid gap-md lg:grid-cols-[1.2fr_1fr]">
        <Block title={t('overviewTitle')}>
          <Facts
            items={[
              { label: t('programme'), value: tSpec(booking.specialization) },
              { label: t('level'), value: tLevel(booking.level) },
              {
                label: t('duration'),
                value: tCommon('minutes', { count: booking.durationMinutes }),
              },
              {
                label: t('perWeek'),
                value: <span className="tabular">{booking.sessionsPerWeek}</span>,
                hidden: booking.sessionsPerWeek === 0,
              },
              {
                label: t('schedule'),
                value: formatWeeklySlots(format, booking.weeklySlots),
                hidden: booking.weeklySlots.length === 0,
              },
              { label: t('timezone'), value: <span dir="ltr">{booking.timezone}</span> },
              {
                label: t('startDate'),
                value: <span className="tabular">{day(booking.startDate)}</span>,
              },
              {
                label: t('autoRenew'),
                value: booking.autoRenew ? tCommon('yes') : tCommon('no'),
                hidden: booking.type !== 'MONTHLY',
              },
              {
                label: t('holdExpires'),
                value: (
                  <span className="tabular">
                    {booking.holdExpiresAt ? when(booking.holdExpiresAt) : ''}
                  </span>
                ),
                hidden: !booking.holdExpiresAt || booking.status !== 'AWAITING_PAYMENT',
              },
              {
                label: t('confirmedAt'),
                value: (
                  <span className="tabular">
                    {booking.confirmedAt ? when(booking.confirmedAt) : ''}
                  </span>
                ),
                hidden: !booking.confirmedAt,
              },
              {
                label: t('cancelledAt'),
                value: (
                  <span className="tabular">
                    {booking.cancelledAt ? when(booking.cancelledAt) : ''}
                  </span>
                ),
                hidden: !booking.cancelledAt,
              },
              {
                label: t('cancelReason'),
                value: <span dir="auto">{booking.cancelReason}</span>,
                hidden: !booking.cancelReason,
              },
            ]}
          />
        </Block>

        <div className="space-y-md">
          <Block title={t('sessionsTitle')}>
            <dl className="grid grid-cols-3 gap-sm sm:grid-cols-5">
              {sessionCounts.map((item) => (
                <div key={item.label} className="rounded-xl bg-paper-sunken p-sm">
                  <dt className="text-body-sm text-ink-3">{item.label}</dt>
                  <dd className="mt-0.5 headline tabular text-h3">{item.value}</dd>
                </div>
              ))}
            </dl>
            {s.nextStartsAt && (
              <p className="mt-sm text-body-sm text-ink-2">
                <span className="text-ink-3">{t('nextClass')}:</span>{' '}
                <span className="tabular">{when(s.nextStartsAt)}</span>
              </p>
            )}
          </Block>

          <Block title={t('agreementTitle')}>
            {booking.agreement ? (
              <Facts
                items={[
                  {
                    label: tCommon('reference'),
                    value: t('agreementVersion', { version: booking.agreement.version }),
                  },
                  {
                    label: t('payerAccepted'),
                    value: booking.agreement.payerAcceptedAt ? (
                      <span className="tabular">{when(booking.agreement.payerAcceptedAt)}</span>
                    ) : (
                      <span className="text-warn">{t('notYet')}</span>
                    ),
                  },
                  {
                    label: t('ustadAccepted'),
                    value: booking.agreement.ustadAcceptedAt ? (
                      <span className="tabular">{when(booking.agreement.ustadAcceptedAt)}</span>
                    ) : (
                      <span className="text-warn">{t('notYet')}</span>
                    ),
                  },
                ]}
              />
            ) : (
              <p className="text-body-sm text-ink-3">{t('noAgreement')}</p>
            )}
          </Block>
        </div>
      </div>

      <section aria-labelledby="periods" className="mt-xl">
        <h2 id="periods" className="mb-sm text-body font-medium text-ink-1">
          {t('periodsTitle')}
        </h2>
        <ol className="grid gap-sm md:grid-cols-2 xl:grid-cols-3">
          {booking.periods.map((period) => (
            <li key={period.id} className="rounded-2xl border border-rule bg-paper-raised p-md">
              <div className="flex items-start justify-between gap-sm">
                <div>
                  <p className="font-medium text-ink-1">{t('period', { n: period.sequence })}</p>
                  <p className="tabular text-body-sm text-ink-3">
                    {day(period.startsOn)} – {day(period.endsOn)}
                  </p>
                </div>
                <PeriodStatusPill status={period.status} />
              </div>
              <div className="mt-sm flex items-baseline justify-between gap-sm text-body-sm">
                <span className="text-ink-2">
                  {tCommon('classes', { count: period.sessionCount })}
                </span>
                <Money
                  minor={period.priceMinor}
                  currency={period.currency}
                  className="font-medium"
                />
              </div>
              <div className="mt-sm flex flex-wrap items-center justify-between gap-sm border-t border-rule pt-sm text-body-sm">
                <span className="text-ink-3">{t('invoice')}</span>
                {period.invoice ? (
                  <span className="inline-flex items-center gap-sm">
                    {canSeeInvoices ? (
                      <Link
                        href={`/admin/payments/invoices/${period.invoice.id}`}
                        className="text-green underline-offset-4 hover:underline"
                        dir="ltr"
                      >
                        {period.invoice.number}
                      </Link>
                    ) : (
                      <span dir="ltr">{period.invoice.number}</span>
                    )}
                    <InvoiceStatusPill status={period.invoice.status} />
                  </span>
                ) : (
                  <span className="text-ink-3">{t('noInvoice')}</span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default function BookingDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
