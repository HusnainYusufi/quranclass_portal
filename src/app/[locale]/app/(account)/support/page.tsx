import { ChevronRightIcon, LifeBuoyIcon, PlusIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireMember } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { TicketStatusPill } from '@/components/learner/status-pill';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listMyTickets, type TicketSummary } from '@/lib/api/support';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.support');
  return { title: t('metaTitle') };
}

async function Tickets() {
  const viewer = await requireMember();
  const t = await getTranslations('learner.support');
  const z = await zonedFormatter(viewer.me.timezone);
  let tickets: TicketSummary[];
  try {
    tickets = (await listMyTickets({ limit: 50 })).items;
  } catch {
    return <LoadError />;
  }
  if (tickets.length === 0) {
    return (
      <Notice
        title={t('emptyTitle')}
        actions={<ButtonLink href="/app/support/new">{t('new')}</ButtonLink>}
      >
        <p>{t('emptyBody')}</p>
      </Notice>
    );
  }
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link
            href={`/app/support/${ticket.id}`}
            className="group grid grid-cols-[auto_1fr_auto] items-center gap-sm px-sm py-sm transition-colors duration-[250ms] hover:bg-green-tint motion-reduce:transition-none sm:gap-md sm:px-md"
          >
            <span className="grid size-11 place-items-center rounded-lg bg-paper-sunken text-ink-3">
              <LifeBuoyIcon aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0 space-y-0.5">
              <span className="flex flex-wrap items-center gap-x-sm gap-y-1">
                <span className="truncate text-body font-medium text-ink-1" dir="auto">
                  {ticket.subject}
                </span>
                <TicketStatusPill status={ticket.status} />
              </span>
              <span className="block truncate text-body-sm text-ink-3">
                <span dir="ltr" className="tabular">
                  {ticket.number}
                </span>{' '}
                · {t(`categories.${ticket.category}`)} ·{' '}
                {t('updated', { date: z.dateTime(ticket.updatedAt) })}
              </span>
            </span>
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 text-ink-4 transition-transform duration-[250ms] group-hover:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function SupportPage() {
  const t = await getTranslations('learner.support');
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <ButtonLink href="/app/support/new">
            <PlusIcon aria-hidden="true" />
            {t('new')}
          </ButtonLink>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <Tickets />
      </Suspense>
    </>
  );
}
