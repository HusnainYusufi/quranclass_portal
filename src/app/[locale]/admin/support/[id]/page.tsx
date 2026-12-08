import type { Metadata } from 'next';
import { ArrowLeftIcon, LockIcon, MailIcon, PhoneIcon, ShieldAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Fact, ShortId } from '@/components/admin-trust/listing';
import { PriorityPill, TicketStatusPill } from '@/components/admin-trust/status';
import { AttachmentButton } from '@/components/admin-trust/support/attachment-button';
import { TicketComposer } from '@/components/admin-trust/support/ticket-composer';
import { TicketControls } from '@/components/admin-trust/support/ticket-controls';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getStaffTicket,
  listAssignableStaff,
  SAFEGUARDING_CATEGORY,
  type StaffTicket,
  type TicketMessage,
} from '@/lib/api/admin-support';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';
import { ComplaintOutcomeForm } from '@/components/reports/complaint-outcome-form';
import { complaintLabels } from '@/components/reports/complaint-labels';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('support') };
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-rule bg-paper-raised p-md">
      <h2 className="mb-sm text-body font-medium text-ink-1">{title}</h2>
      {children}
    </section>
  );
}

/** One ticket: the conversation, internal notes, and the desk controls (PRD §22). */
async function Ticket({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('support.handle')) return <Forbidden title={tAdmin('support')} />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let ticket: StaffTicket;
  try {
    ticket = await getStaffTicket(id);
  } catch (error) {
    // Child-safety tickets answer 404 without support.safeguarding.
    if (isNotFound(error)) notFound();
    throw error;
  }
  const safeguarding = ticket.category === SAFEGUARDING_CATEGORY;
  const staff = await listAssignableStaff(safeguarding ? 'support.safeguarding' : 'support.handle')
    .then((page) => page.items.map(({ id, fullName }) => ({ id, fullName })))
    .catch(() => null);

  const t = await getTranslations('adminTrust.support');
  const tCategory = await getTranslations('adminTrust.enums.ticketCategory');
  const format = await getFormatter();
  const tz = viewer.me.timezone;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone: tz });

  return (
    <>
      <ButtonLink href="/admin/support" variant="ghost" className="-ms-sm mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:-scale-x-100" />
        {t('back')}
      </ButtonLink>
      <header className="mb-lg space-y-xs">
        <p dir="ltr" className="font-mono text-body-sm text-gold-ink">
          {ticket.number}
        </p>
        <h1 dir="auto" className="headline text-h2">
          {ticket.subject}
        </h1>
        <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-2">
          <TicketStatusPill status={ticket.status} />
          <PriorityPill priority={ticket.priority} />
          <span
            className={cn(
              'inline-flex items-center gap-1',
              safeguarding ? 'font-medium text-danger' : 'text-ink-2',
            )}
          >
            {safeguarding && <ShieldAlertIcon aria-hidden="true" className="size-4" />}
            {tCategory(ticket.category)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{t('opened', { time: when(ticket.createdAt) })}</span>
        </div>
      </header>

      {safeguarding && (
        <div
          role="note"
          className="mb-lg flex gap-sm rounded-xl border border-danger/40 bg-danger/10 p-md text-body-sm text-ink-1"
        >
          <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
          <p>{t('safeguardingBanner')}</p>
        </div>
      )}

      <div className="grid gap-md lg:grid-cols-[1fr_20rem]">
        <div className="space-y-md">
          <ol aria-label={t('conversation')} className="space-y-sm">
            {ticket.messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                ticketId={ticket.id}
                requesterName={ticket.requester.fullName}
                time={when(message.createdAt)}
                labels={{
                  note: t('internalNote'),
                  noteHint: t('internalNoteHint'),
                  team: t('supportTeam'),
                }}
              />
            ))}
          </ol>
          <TicketComposer ticketId={ticket.id} closed={ticket.status === 'CLOSED'} />
        </div>

        <aside className="space-y-md">
          <Panel title={t('desk')}>
            <TicketControls
              ticketId={ticket.id}
              status={ticket.status}
              priority={ticket.priority}
              assigneeId={ticket.assigneeId}
              assigneeName={ticket.assigneeName}
              viewerId={viewer.me.id}
              staff={staff}
            />
          </Panel>
          {(ticket.category === 'TEACHER_COMPLAINT' || ticket.category === 'CHILD_SAFETY') && (
            <Panel title={(await getTranslations('reports.complaint'))('title')}>
              <ComplaintOutcomeForm
                ticketId={ticket.id}
                outcome={ticket.complaint?.outcome ?? null}
                note={ticket.complaint?.note ?? null}
                labels={await complaintLabels(ticket.complaint ?? null, viewer.me.timezone)}
              />
            </Panel>
          )}
          <Panel title={t('requester')}>
            <p dir="auto" className="text-body font-medium text-ink-1">
              {ticket.requester.fullName}
            </p>
            <ul className="mt-xs space-y-1 text-body-sm">
              {ticket.requester.email && (
                <li>
                  <a
                    href={`mailto:${ticket.requester.email}`}
                    dir="ltr"
                    className="inline-flex min-h-9 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                  >
                    <MailIcon aria-hidden="true" className="size-4" />
                    {ticket.requester.email}
                  </a>
                </li>
              )}
              {ticket.requester.phone && (
                <li>
                  <a
                    href={`tel:${ticket.requester.phone}`}
                    dir="ltr"
                    className="inline-flex min-h-9 items-center gap-1.5 text-green underline-offset-4 hover:underline"
                  >
                    <PhoneIcon aria-hidden="true" className="size-4" />
                    {ticket.requester.phone}
                  </a>
                </li>
              )}
            </ul>
          </Panel>
          {(ticket.sessionId || ticket.bookingId || ticket.resolvedAt) && (
            <Panel title={t('related')}>
              <dl>
                {ticket.sessionId && (
                  <Fact term={t('session')}>
                    {viewer.can('bookings.manage') ? (
                      <ButtonLink
                        href={`/admin/monitoring/sessions/${ticket.sessionId}`}
                        variant="link"
                        size="sm"
                        className="h-auto px-0"
                      >
                        {t('openSession')}
                      </ButtonLink>
                    ) : (
                      <ShortId id={ticket.sessionId} />
                    )}
                  </Fact>
                )}
                {ticket.bookingId && (
                  <Fact term={t('booking')}>
                    <ShortId id={ticket.bookingId} />
                  </Fact>
                )}
                {ticket.resolvedAt && <Fact term={t('resolvedAt')}>{when(ticket.resolvedAt)}</Fact>}
              </dl>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}

function Message({
  message,
  ticketId,
  requesterName,
  time,
  labels,
}: {
  message: TicketMessage;
  ticketId: string;
  requesterName: string;
  time: string;
  labels: { note: string; noteHint: string; team: string };
}) {
  const fromRequester = message.authorRole === 'REQUESTER';
  const author = fromRequester ? requesterName : (message.authorName ?? labels.team);
  return (
    <li
      className={cn(
        'flex',
        message.internal ? 'justify-stretch' : fromRequester ? 'justify-start' : 'justify-end',
      )}
    >
      <article
        className={cn(
          'w-full space-y-xs rounded-xl p-md',
          message.internal
            ? 'border border-dashed border-gold bg-gold-tint/50'
            : fromRequester
              ? 'max-w-[42rem] border border-rule bg-paper-raised'
              : 'max-w-[42rem] border border-green/30 bg-green-tint',
        )}
      >
        <header className="flex flex-wrap items-center justify-between gap-x-sm text-body-sm">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-1">
            {message.internal && <LockIcon aria-hidden="true" className="size-3.5 text-gold-ink" />}
            <span dir="auto">{author}</span>
            {message.internal && <span className="font-normal text-gold-ink">· {labels.note}</span>}
          </span>
          <time dateTime={message.createdAt} className="text-ink-3">
            {time}
          </time>
        </header>
        <p dir="auto" className="text-body whitespace-pre-line text-ink-1">
          {message.body}
        </p>
        {message.attachments.length > 0 && (
          <ul className="flex flex-wrap gap-xs pt-xs">
            {message.attachments.map((attachment) => (
              <li key={attachment.id} className="max-w-full">
                <AttachmentButton ticketId={ticketId} attachment={attachment} />
              </li>
            ))}
          </ul>
        )}
        {message.internal && <p className="text-label text-gold-ink">{labels.noteHint}</p>}
      </article>
    </li>
  );
}

export default function TicketPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-20 w-full max-w-xl" />
          <div className="grid gap-md lg:grid-cols-[1fr_20rem]">
            <Skeleton className="h-96 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      }
    >
      <Ticket params={params} />
    </Suspense>
  );
}
