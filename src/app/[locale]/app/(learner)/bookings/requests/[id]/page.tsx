import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { withdrawRequestAction } from '@/app/[locale]/app/(learner)/bookings/actions';
import { PageHeader } from '@/components/app/page-header';
import { requireLearner } from '@/components/learner/access';
import { ActionButton } from '@/components/learner/action-button';
import { WeeklyLines } from '@/components/learner/booking-parts';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { RequestStatusPill } from '@/components/learner/status-pill';
import { Timeline, type TimelineStep } from '@/components/learner/timeline';
import { ButtonLink } from '@/components/ui/button-link';
import { UstadPhoto } from '@/components/ustad/ustad-photo';
import { getRequest, type BookingRequestView } from '@/lib/api/bookings';
import { isNotFound } from '@/lib/api/errors';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.request');
  return { title: t('metaTitle') };
}

async function RequestDetail({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireLearner();
  const t = await getTranslations('learner.request');
  const tEnums = await getTranslations('enums');
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);

  let request: BookingRequestView;
  try {
    request = await getRequest(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }

  const answered = request.status !== 'PENDING';
  const steps: TimelineStep[] = [
    { label: t('stepSent'), state: 'done', detail: z.dateTime(request.createdAt) },
    {
      label:
        request.status === 'DECLINED'
          ? t('stepDeclined')
          : request.status === 'EXPIRED'
            ? t('stepExpired')
            : request.status === 'WITHDRAWN'
              ? t('stepWithdrawn')
              : t('stepAccepted'),
      state:
        request.status === 'ACCEPTED'
          ? 'done'
          : request.status === 'PENDING'
            ? 'current'
            : 'stopped',
      detail: request.respondedAt
        ? z.dateTime(request.respondedAt)
        : request.status === 'PENDING'
          ? t('replyBy', { time: z.dateTime(request.expiresAt) })
          : null,
    },
    { label: t('stepAgreement'), state: request.status === 'ACCEPTED' ? 'current' : 'todo' },
    { label: t('stepPay'), state: 'todo' },
    { label: t('stepConfirmed'), state: 'todo' },
  ];
  const name =
    (await getLocale()) === 'ur' && request.package.nameUr
      ? request.package.nameUr
      : request.package.name;

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={name}
        actions={<RequestStatusPill status={request.status} />}
      />
      <div className="space-y-lg">
        <div className="rounded-xl border border-rule bg-paper-raised p-md">
          <Timeline steps={steps} label={t('journey')} />
        </div>

        {request.status === 'ACCEPTED' && request.bookingId && (
          <div className="flex flex-wrap items-center justify-between gap-md rounded-xl border border-green/30 bg-green-tint p-md">
            <p className="text-body text-ink-1">
              {t('acceptedBody', { name: request.teacher.displayName })}
            </p>
            <ButtonLink href={`/app/bookings/${request.bookingId}`}>{t('openBooking')}</ButtonLink>
          </div>
        )}
        {request.status === 'DECLINED' && (
          <div className="space-y-xs rounded-xl border border-danger/25 bg-danger/5 p-md">
            <p className="text-body font-medium text-ink-1">{t('declinedTitle')}</p>
            {request.declineReason && (
              <p className="text-body-sm text-ink-2" dir="auto">
                “{request.declineReason}”
              </p>
            )}
            <ButtonLink href="/ustads" variant="outline" size="sm">
              {t('findAnother')}
            </ButtonLink>
          </div>
        )}
        {request.status === 'EXPIRED' && (
          <div className="space-y-xs rounded-xl border border-rule bg-paper-sunken p-md">
            <p className="text-body text-ink-1">{t('expiredBody')}</p>
            <ButtonLink href={`/app/book/${request.teacher.id}`} variant="outline" size="sm">
              {t('tryAgain')}
            </ButtonLink>
          </div>
        )}

        <div className="grid gap-md lg:grid-cols-[1fr_20rem]">
          <Section title={t('details')}>
            <dl className="grid gap-sm text-body-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-3">{t('learner')}</dt>
                <dd className="text-ink-1" dir="auto">
                  {request.student.name}
                </dd>
              </div>
              <div>
                <dt className="text-ink-3">{t('course')}</dt>
                <dd className="text-ink-1">
                  {tEnums(`specialization.${request.specialization}`)} ·{' '}
                  {tEnums(`level.${request.level}`)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-3">{t('length')}</dt>
                <dd className="text-ink-1">{t('minutes', { count: request.durationMinutes })}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-ink-3">{t('when')}</dt>
                <dd className="text-ink-1">
                  {request.type === 'MONTHLY' ? (
                    <>
                      <p>{t('startsOn', { date: z.calendar(request.startDate) })}</p>
                      <WeeklyLines
                        slots={request.weeklySlots}
                        timezone={request.timezone}
                        viewerTimezone={zone}
                      />
                    </>
                  ) : (
                    <ul className="tabular">
                      {request.sessionStarts.map((start) => (
                        <li key={start}>{z.dateTime(start)}</li>
                      ))}
                    </ul>
                  )}
                </dd>
              </div>
              {request.message && (
                <div className="sm:col-span-2">
                  <dt className="text-ink-3">{t('message')}</dt>
                  <dd className="whitespace-pre-line text-ink-1" dir="auto">
                    {request.message}
                  </dd>
                </div>
              )}
            </dl>
          </Section>

          <aside className="space-y-md">
            <Section title={t('ustad')}>
              <div className="flex items-center gap-sm">
                <UstadPhoto
                  name={request.teacher.displayName}
                  photoUrl={request.teacher.photoUrl}
                  className="size-12"
                />
                <p className="text-body font-medium text-ink-1">{request.teacher.displayName}</p>
              </div>
            </Section>
            <Section title={t('price')}>
              <dl className="space-y-1 tabular text-body-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-3">{t('subtotal')}</dt>
                  <dd>{z.money(request.price.subtotalMinor, request.price.currency)}</dd>
                </div>
                {request.price.discountMinor > 0 && (
                  <div className="flex justify-between text-green">
                    <dt>
                      {request.price.couponCode
                        ? t('coupon', { code: request.price.couponCode })
                        : t('discount')}
                    </dt>
                    <dd>−{z.money(request.price.discountMinor, request.price.currency)}</dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <dt className="text-body text-ink-1">{t('total')}</dt>
                  <dd className="headline text-h3">
                    {z.money(request.price.totalMinor, request.price.currency)}
                  </dd>
                </div>
              </dl>
              {!answered && <p className="mt-sm text-body-sm text-ink-3">{t('payLater')}</p>}
            </Section>
            {request.status === 'PENDING' && (
              <ActionButton
                action={withdrawRequestAction.bind(null, request.id)}
                done={t('withdrawn')}
                variant="destructive"
                className="w-full"
                confirm={{
                  title: t('withdrawTitle'),
                  body: t('withdrawBody'),
                  action: t('withdraw'),
                }}
              >
                {t('withdraw')}
              </ActionButton>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}

export default function RequestPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <RequestDetail params={params} />
    </Suspense>
  );
}
