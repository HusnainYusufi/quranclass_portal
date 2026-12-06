import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireLearner } from '@/components/learner/access';
import { BookingRow, RequestRow } from '@/components/learner/booking-parts';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { listMyBookings, listMyRequests, type BookingStatus } from '@/lib/api/bookings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.bookings');
  return { title: t('metaTitle') };
}

const ACTIVE: ReadonlySet<BookingStatus> = new Set(['AWAITING_PAYMENT', 'CONFIRMED', 'PAST_DUE']);

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="space-y-sm">
      <h2 className="flex items-baseline gap-sm text-body font-medium text-ink-1">
        {title}
        <span className="tabular text-body-sm text-ink-3">{count}</span>
      </h2>
      <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
        {children}
      </ul>
    </section>
  );
}

async function Bookings() {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.bookings');
  const zone = viewer.me.timezone;
  const header = (
    <PageHeader
      eyebrow={t('eyebrow')}
      title={t('title')}
      actions={
        <ButtonLink href="/ustads" variant="outline">
          {t('findUstad')}
        </ButtonLink>
      }
    />
  );
  let requests, bookings;
  try {
    [requests, bookings] = await Promise.all([
      listMyRequests({ limit: 30 }),
      listMyBookings({ limit: 50 }),
    ]);
  } catch {
    return (
      <>
        {header}
        <LoadError />
      </>
    );
  }
  const open = requests.items.filter((r) => r.status !== 'ACCEPTED');
  const active = bookings.items.filter((b) => ACTIVE.has(b.status));
  const earlier = bookings.items.filter((b) => !ACTIVE.has(b.status));

  if (open.length === 0 && bookings.items.length === 0) {
    return (
      <>
        {header}
        <Notice
          title={t('emptyTitle')}
          actions={<ButtonLink href="/ustads">{t('findUstad')}</ButtonLink>}
        >
          <p>{t('emptyBody')}</p>
        </Notice>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="space-y-xl">
        {open.length > 0 && (
          <Group title={t('requests')} count={open.length}>
            {open.map((request) => (
              <li key={request.id}>
                <RequestRow request={request} viewerTimezone={zone} />
              </li>
            ))}
          </Group>
        )}
        {active.length > 0 && (
          <Group title={t('active')} count={active.length}>
            {active.map((booking) => (
              <li key={booking.id}>
                <BookingRow booking={booking} viewerTimezone={zone} />
              </li>
            ))}
          </Group>
        )}
        {earlier.length > 0 && (
          <Group title={t('earlier')} count={earlier.length}>
            {earlier.map((booking) => (
              <li key={booking.id}>
                <BookingRow booking={booking} viewerTimezone={zone} />
              </li>
            ))}
          </Group>
        )}
      </div>
    </>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Bookings />
    </Suspense>
  );
}
