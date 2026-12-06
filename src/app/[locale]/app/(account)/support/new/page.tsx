import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireMember } from '@/components/learner/access';
import { DetailSkeleton } from '@/components/learner/page-states';
import { TicketForm } from '@/components/learner/support/ticket-form';
import { TICKET_CATEGORIES, type TicketCategory } from '@/lib/api/support';

type SearchParams = Promise<{ category?: string; booking?: string; session?: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.support');
  return { title: t('newTitle') };
}

/** Learners never need the Ustad-side categories, and Ustads never need the learner ones. */
function categoriesFor(roles: readonly string[]): readonly TicketCategory[] {
  const ustad = roles.includes('ustad');
  const learner = roles.includes('student') || roles.includes('parent');
  if (!ustad && !learner) return TICKET_CATEGORIES;
  return TICKET_CATEGORIES.filter((category) => {
    if (category === 'STUDENT_COMPLAINT' || category === 'VERIFICATION') return ustad;
    if (category === 'TEACHER_COMPLAINT' || category === 'REFUND') return learner;
    return true;
  });
}

async function NewTicket({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireMember();
  const t = await getTranslations('learner.support');
  const { category, booking, session } = await searchParams;
  const categories = categoriesFor(viewer.roles);
  const initial = categories.find((c) => c === category);
  const bookingId = booking && UUID.test(booking) ? booking : undefined;
  const sessionId = session && UUID.test(session) ? session : undefined;
  return (
    <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 rounded-xl border border-rule bg-paper-raised p-md">
        {(bookingId || sessionId) && (
          <p className="mb-md rounded-md bg-green-tint px-sm py-xs text-body-sm text-ink-2">
            {sessionId ? t('aboutClass') : t('aboutBooking')}
          </p>
        )}
        <TicketForm
          categories={categories}
          initialCategory={initial}
          bookingId={bookingId}
          sessionId={sessionId}
        />
      </div>
      <aside className="space-y-sm text-body-sm text-ink-2">
        <h2 className="text-body font-medium text-ink-1">{t('expectTitle')}</h2>
        <p>{t('expectBody')}</p>
        <p className="text-ink-3">{t('privacyNote')}</p>
      </aside>
    </div>
  );
}

export default async function NewTicketPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('learner.support');
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('newTitle')} />
      <Suspense fallback={<DetailSkeleton />}>
        <NewTicket searchParams={searchParams} />
      </Suspense>
    </>
  );
}
