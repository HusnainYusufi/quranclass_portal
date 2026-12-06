import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireMember } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { TicketStatusPill } from '@/components/learner/status-pill';
import { AttachmentLink } from '@/components/learner/support/attachment-link';
import { ReplyForm } from '@/components/learner/support/reply-form';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { isNotFound } from '@/lib/api/errors';
import { getTicket, type TicketDetail } from '@/lib/api/support';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.support');
  return { title: t('ticketTitle') };
}

async function Ticket({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireMember();
  const t = await getTranslations('learner.support');
  const z = await zonedFormatter(viewer.me.timezone);

  let ticket: TicketDetail;
  try {
    ticket = await getTicket(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  // The API never sends internal notes to requesters; filter anyway.
  const messages = ticket.messages
    .filter((message) => !message.internal)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const closed = ticket.status === 'CLOSED';

  return (
    <>
      <PageHeader
        eyebrow={t('ticketEyebrow', { number: ticket.number })}
        title={ticket.subject}
        actions={<TicketStatusPill status={ticket.status} />}
      />
      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-md">
          {ticket.status === 'WAITING_ON_REQUESTER' && (
            <p className="rounded-xl border border-gold/50 bg-gold-tint p-md text-body-sm text-ink-1">
              {t('waitingOnYou')}
            </p>
          )}
          <ol className="space-y-sm" aria-label={t('thread')}>
            {messages.map((message) => {
              const mine = message.authorRole === 'REQUESTER';
              return (
                <li key={message.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                  <article
                    className={cn(
                      'max-w-[min(100%,40rem)] space-y-xs rounded-xl border p-md',
                      mine ? 'border-green/30 bg-green-tint' : 'border-rule bg-paper-raised',
                    )}
                  >
                    <header className="flex flex-wrap items-baseline justify-between gap-x-md gap-y-0.5 text-body-sm">
                      <span className="font-medium text-ink-1" dir="auto">
                        {mine ? t('you') : (message.authorName ?? t('team'))}
                        {!mine && (
                          <span className="font-normal text-ink-3"> · {t('teamRole')}</span>
                        )}
                      </span>
                      <time dateTime={message.createdAt} className="text-ink-3">
                        {z.dateTime(message.createdAt)}
                      </time>
                    </header>
                    <p className="text-body whitespace-pre-line text-ink-1" dir="auto">
                      {message.body}
                    </p>
                    {message.attachments.length > 0 && (
                      <ul className="flex flex-wrap gap-xs pt-xs">
                        {message.attachments.map((file) => (
                          <li key={file.id} className="max-w-full">
                            <AttachmentLink
                              ticketId={ticket.id}
                              fileId={file.id}
                              name={file.originalName}
                              contentType={file.contentType}
                              sizeBytes={file.sizeBytes}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
          {closed ? (
            <p className="rounded-xl border border-dashed border-rule-strong p-md text-body-sm text-ink-3">
              {t('closedNote')}{' '}
              <Link
                href="/app/support/new"
                className="font-medium text-green underline-offset-4 hover:underline"
              >
                {t('new')}
              </Link>
            </p>
          ) : (
            <div className="rounded-xl border border-rule bg-paper-raised p-md">
              <ReplyForm ticketId={ticket.id} resolved={ticket.status === 'RESOLVED'} />
            </div>
          )}
        </div>
        <aside className="space-y-md">
          <Section title={t('details')}>
            <dl className="space-y-xs text-body-sm">
              <div>
                <dt className="text-ink-3">{t('category')}</dt>
                <dd className="text-ink-1">{t(`categories.${ticket.category}`)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">{t('opened')}</dt>
                <dd className="text-ink-1">{z.dateTime(ticket.createdAt)}</dd>
              </div>
              {ticket.resolvedAt && (
                <div>
                  <dt className="text-ink-3">{t('resolved')}</dt>
                  <dd className="text-ink-1">{z.dateTime(ticket.resolvedAt)}</dd>
                </div>
              )}
            </dl>
            <div className="mt-sm flex flex-wrap gap-xs">
              {ticket.sessionId && (
                <ButtonLink href={`/app/classes/${ticket.sessionId}`} variant="outline" size="sm">
                  {t('openClass')}
                </ButtonLink>
              )}
              {ticket.bookingId && (
                <ButtonLink href={`/app/bookings/${ticket.bookingId}`} variant="outline" size="sm">
                  {t('openBooking')}
                </ButtonLink>
              )}
            </div>
          </Section>
          <ButtonLink href="/app/support" variant="ghost" size="sm">
            {t('allRequests')}
          </ButtonLink>
        </aside>
      </div>
    </>
  );
}

export default function TicketPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Ticket params={params} />
    </Suspense>
  );
}
