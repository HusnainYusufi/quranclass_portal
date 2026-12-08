import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { weeklyAnchor } from '@/components/teaching/dates';
import {
  EmptyNote,
  FilterTabs,
  NextPage,
  one,
  type SearchParams,
} from '@/components/teaching/filters';
import { RequestActions } from '@/components/teaching/request-actions';
import { ButtonLink } from '@/components/ui/button-link';
import { listIncomingRequests, type RequestStatus } from '@/lib/api/teaching';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../area-skeleton';

const STATUSES: RequestStatus[] = ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN'];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.requests');
  return { title: t('title') };
}

/** Incoming booking requests (PRD §9): accept, or decline with a reason. */
async function Requests({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.requests');
  const tStatus = await getTranslations('teaching.requestStatus');
  const tSpec = await getTranslations('enums.specialization');
  const tLevel = await getTranslations('enums.level');
  const tScheduling = await getTranslations('scheduling.ustadBooking');
  const format = await getFormatter();
  const params = await searchParams;
  const status = STATUSES.find((s) => s === one(params.status)) ?? 'PENDING';
  const cursor = one(params.cursor);
  const page = await listIncomingRequests({ status, cursor, limit: 20 });
  const timeZone = viewer.me.timezone;
  // Server Component: rendered once per request, so one reading of the clock.
  const now = new Date().getTime();

  const slot = (weekday: number, minute: number) =>
    `${format.dateTime(weeklyAnchor(weekday), { weekday: 'short', timeZone: 'UTC' })} ${format.dateTime(
      weeklyAnchor(weekday, minute),
      { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' },
    )}`;

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      <FilterTabs
        label={t('filterLabel')}
        items={STATUSES.map((s) => ({
          key: s,
          label: tStatus(s),
          href: s === 'PENDING' ? '/app/ustad/requests' : `/app/ustad/requests?status=${s}`,
          active: s === status,
        }))}
      />
      {page.items.length === 0 ? (
        <EmptyNote title={status === 'PENDING' ? t('emptyPending') : t('empty')}>
          {status === 'PENDING' && t('emptyPendingBody')}
        </EmptyNote>
      ) : (
        <ul className="grid gap-md lg:grid-cols-2">
          {page.items.map((request) => (
            <li
              key={request.id}
              className="flex flex-col gap-md rounded-2xl border border-rule bg-paper-raised p-lg"
            >
              <header className="flex flex-wrap items-start justify-between gap-sm">
                <div className="min-w-0 space-y-0.5">
                  <h2 className="truncate headline text-h3" dir="auto">
                    {request.student.name}
                  </h2>
                  <p className="text-body-sm text-ink-2">
                    {tSpec(request.specialization)} · {tLevel(request.level)} ·{' '}
                    {t('minutes', { count: request.durationMinutes })}
                  </p>
                </div>
                {request.status === 'PENDING' ? (
                  <span className="rounded-full bg-gold-tint px-2 py-0.5 text-label font-medium text-gold-ink">
                    {t('expires', { when: format.relativeTime(new Date(request.expiresAt), now) })}
                  </span>
                ) : (
                  <span className="rounded-full bg-paper-sunken px-2 py-0.5 text-label text-ink-2">
                    {tStatus(request.status)}
                  </span>
                )}
              </header>
              <dl className="grid gap-x-md gap-y-xs text-body-sm sm:grid-cols-[auto_1fr]">
                <dt className="text-ink-3">{t('package')}</dt>
                <dd dir="auto">{request.package.name}</dd>
                <dt className="text-ink-3">{t('starts')}</dt>
                <dd>
                  {format.dateTime(new Date(`${request.startDate}T00:00:00Z`), {
                    dateStyle: 'medium',
                    timeZone: 'UTC',
                  })}
                </dd>
                {request.weeklySlots.length > 0 && (
                  <>
                    <dt className="text-ink-3">{t('weekly')}</dt>
                    <dd>
                      {request.weeklySlots.map((s) => slot(s.weekday, s.startMinute)).join(' · ')}
                      {request.timezone !== timeZone && (
                        <span className="block text-label text-ink-3">
                          {t('theirZone', { zone: request.timezone })}
                        </span>
                      )}
                    </dd>
                  </>
                )}
                {request.sessionStarts.length > 0 && (
                  <>
                    <dt className="text-ink-3">{t('firstClasses')}</dt>
                    <dd className="tabular">
                      {request.sessionStarts
                        .slice(0, 3)
                        .map((iso) =>
                          format.dateTime(new Date(iso), {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone,
                          }),
                        )
                        .join(' · ')}
                    </dd>
                  </>
                )}
              </dl>
              {request.message && (
                <blockquote
                  dir="auto"
                  className="border-s-2 border-gold ps-sm text-body-sm text-ink-2 italic"
                >
                  {request.message}
                </blockquote>
              )}
              {request.declineReason && (
                <p className="text-body-sm text-ink-3" dir="auto">
                  <span className="font-medium text-ink-2">{t('yourReason')}: </span>
                  {request.declineReason}
                </p>
              )}
              {request.status === 'PENDING' && (
                <div className="mt-auto">
                  <RequestActions
                    requestId={request.id}
                    studentName={request.student.name}
                    viewerTimezone={timeZone}
                  />
                </div>
              )}
              {request.bookingId && (
                <div className="mt-auto">
                  <ButtonLink
                    href={`/app/ustad/bookings/${request.bookingId}`}
                    variant="outline"
                    size="sm"
                  >
                    {tScheduling('openBooking')}
                  </ButtonLink>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <NextPage
        href={
          page.nextCursor
            ? `/app/ustad/requests?${new URLSearchParams({ ...(status === 'PENDING' ? {} : { status }), cursor: page.nextCursor })}`
            : null
        }
      >
        {t('more')}
      </NextPage>
    </>
  );
}

export default function RequestsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <Requests searchParams={searchParams} />
    </Suspense>
  );
}
