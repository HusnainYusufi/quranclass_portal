import type { Metadata } from 'next';
import { ArrowLeftIcon, EyeIcon, ShieldAlertIcon } from 'lucide-react';
import { getFormatter, getNow, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Fact, ShortId } from '@/components/admin-trust/listing';
import { PresenceTimeline } from '@/components/admin-trust/monitoring/presence-timeline';
import { ResolveForm } from '@/components/admin-trust/monitoring/resolve-form';
import { SessionStatusPill } from '@/components/admin-trust/status';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getAdminSession,
  getSessionQuality,
  RESOLVABLE_STATUSES,
  type AdminSessionDetail,
  type QualitySummary,
} from '@/lib/api/admin-classes';
import { getClassChatLog } from '@/lib/api/classroom-live';
import type { ChatMessage } from '@/lib/api/classroom-live-shared';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.sessions');
  return { title: t('detailTitle') };
}

const LIVE_STATUSES = new Set(['WAITING_FOR_USTAD', 'WAITING_FOR_STUDENT', 'IN_PROGRESS']);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-rule bg-paper-raised p-md">
      <h2 className="mb-sm text-body font-medium text-ink-1">{title}</h2>
      {children}
    </section>
  );
}

async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('adminTrust.sessions');
  if (!viewer.can('bookings.manage')) return <Forbidden title={t('detailTitle')} />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let session: AdminSessionDetail;
  try {
    session = await getAdminSession(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }
  const [quality, chatLog]: [QualitySummary | null, ChatMessage[] | null] = viewer.can(
    'classes.monitor',
  )
    ? await Promise.all([
        getSessionQuality(id).catch(() => null),
        getClassChatLog(id).catch(() => null),
      ])
    : [null, null];
  const tEnd = await getTranslations('classroom.end.reasons');
  const tDispute = await getTranslations('classroom.outcome.reasons');
  const tStatus = await getTranslations('adminTrust.enums.sessionStatus');
  const tChatRole = await getTranslations('adminTrust.enums.participantRole');

  const tKind = await getTranslations('adminTrust.enums.sessionKind');
  const tRole = await getTranslations('adminTrust.enums.participantRole');
  const tAdmin = await getTranslations('admin');
  const format = await getFormatter();
  const tz = viewer.me.timezone;
  const when = (iso: string | null) =>
    iso
      ? format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone: tz })
      : '—';
  const clockTime = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { timeStyle: 'medium', timeZone: tz }) : '—';
  const minutes = (seconds: number | null) =>
    seconds === null ? '—' : t('minutes', { count: Math.round(seconds / 60) });

  const live = LIVE_STATUSES.has(session.status);
  const resolvable = RESOLVABLE_STATUSES.includes(session.status);
  const openUntil = live
    ? (await getNow()).getTime()
    : new Date(session.attendance.endedAt ?? session.endsAt).getTime();
  const roleOf = new Map(session.connectionEvents.map((event) => [event.userId, event.role]));
  const a = session.attendance;
  const disputer = session.dispute ? roleOf.get(session.dispute.disputedById) : undefined;

  return (
    <>
      <ButtonLink href="/admin/monitoring/sessions" variant="ghost" className="-ms-sm mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:-scale-x-100" />
        {t('back')}
      </ButtonLink>
      <header className="mb-xl flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">{tAdmin('monitoring')}</p>
          <h1 className="headline text-h2">
            <span dir="auto">{session.teacher.displayName}</span>
            <span className="text-ink-3"> · </span>
            <span dir="auto">{session.student.fullName}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-2">
            <SessionStatusPill status={session.status} />
            <span>{when(session.startsAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{tKind(session.kind)}</span>
            <span aria-hidden="true">·</span>
            <span>{t('minutes', { count: session.durationMinutes })}</span>
          </div>
        </div>
        {live && viewer.can('classes.monitor') && (
          <ButtonLink href={`/admin/monitoring/${session.id}`}>
            <EyeIcon aria-hidden="true" />
            {t('observe')}
          </ButtonLink>
        )}
      </header>

      <div className="grid gap-md lg:grid-cols-[1fr_22rem]">
        <div className="space-y-md">
          <Section title={t('presence')}>
            <PresenceTimeline
              startsAt={session.startsAt}
              endsAt={session.endsAt}
              events={session.connectionEvents}
              openUntil={openUntil}
              timeZone={tz}
            />
          </Section>

          <Section title={t('attendance')}>
            <dl className="grid gap-x-lg sm:grid-cols-2">
              <Fact term={t('ustadJoined')}>{clockTime(a.teacherJoinedAt)}</Fact>
              <Fact term={t('learnerJoined')}>{clockTime(a.studentJoinedAt)}</Fact>
              <Fact term={t('ustadLate')}>{minutes(a.teacherLateSeconds)}</Fact>
              <Fact term={t('learnerLate')}>{minutes(a.studentLateSeconds)}</Fact>
              <Fact term={t('overlap')}>{minutes(a.overlapSeconds)}</Fact>
              <Fact term={t('interruptions')}>
                <span className="tabular">{a.interruptions}</span>
              </Fact>
              <Fact term={t('ended')}>{clockTime(a.endedAt)}</Fact>
              <Fact term={t('endReason')}>{a.endReason ?? '—'}</Fact>
              <Fact term={t('finalized')}>{when(a.finalizedAt)}</Fact>
              {session.earlyEnd && (
                <Fact term={t('earlyEnd')}>
                  {tEnd(session.earlyEnd.reason)}
                  <span className="text-ink-3"> · {clockTime(session.earlyEnd.at)}</span>
                  {session.earlyEnd.note && (
                    <span dir="auto" className="block text-ink-2">
                      “{session.earlyEnd.note}”
                    </span>
                  )}
                </Fact>
              )}
              {session.cancelReason && (
                <Fact term={t('cancelReason')}>
                  <span dir="auto">{session.cancelReason}</span>
                </Fact>
              )}
            </dl>
          </Section>

          {session.dispute && (
            <Section title={t('dispute')}>
              <dl className="grid gap-x-lg sm:grid-cols-2">
                <Fact term={t('disputedOutcome')}>{tStatus(session.dispute.previousStatus)}</Fact>
                <Fact term={t('disputeReason')}>{tDispute(session.dispute.reason)}</Fact>
                <Fact term={t('disputedAt')}>{when(session.dispute.disputedAt)}</Fact>
                <Fact term={t('disputedBy')}>
                  {disputer ? tRole(disputer) : <ShortId id={session.dispute.disputedById} />}
                </Fact>
              </dl>
              <p dir="auto" className="mt-sm text-body-sm whitespace-pre-line text-ink-1">
                {session.dispute.details}
              </p>
              {session.dispute.ticketId && (
                <ButtonLink
                  href={`/admin/support/${session.dispute.ticketId}`}
                  variant="ghost"
                  size="sm"
                  className="-ms-sm mt-xs"
                >
                  {t('openTicket')}
                </ButtonLink>
              )}
            </Section>
          )}

          {quality && (
            <Section title={t('quality')}>
              {quality.participants.length === 0 ? (
                <p className="text-body-sm text-ink-3">{t('noQuality')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-body-sm">
                    <caption className="sr-only">{t('quality')}</caption>
                    <thead className="text-ink-3">
                      <tr className="border-b border-rule">
                        <th scope="col" className="py-2 pe-md text-start font-medium">
                          {t('participant')}
                        </th>
                        <th scope="col" className="py-2 pe-md text-start font-medium">
                          {t('rtt')}
                        </th>
                        <th scope="col" className="py-2 pe-md text-start font-medium">
                          {t('loss')}
                        </th>
                        <th scope="col" className="py-2 pe-md text-start font-medium">
                          {t('jitter')}
                        </th>
                        <th scope="col" className="py-2 text-start font-medium">
                          {t('audioOnly')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule tabular">
                      {quality.participants.map((p) => {
                        const role = roleOf.get(p.userId);
                        const poor = (p.avgPacketLossPercent ?? 0) >= 3 || (p.p95RttMs ?? 0) >= 400;
                        return (
                          <tr key={p.userId}>
                            <td className="py-2 pe-md">
                              {role ? tRole(role) : <ShortId id={p.userId} />}
                              {poor && (
                                <span className="ms-xs inline-flex items-center gap-1 text-warn">
                                  <ShieldAlertIcon aria-hidden="true" className="size-3.5" />
                                  {t('poor')}
                                </span>
                              )}
                            </td>
                            <td className="py-2 pe-md">
                              {p.avgRttMs === null ? '—' : t('ms', { value: p.avgRttMs })}
                              {p.p95RttMs !== null && (
                                <span className="text-ink-3">
                                  {' '}
                                  · p95 {t('ms', { value: p.p95RttMs })}
                                </span>
                              )}
                            </td>
                            <td className="py-2 pe-md">
                              {p.avgPacketLossPercent === null
                                ? '—'
                                : format.number(p.avgPacketLossPercent / 100, {
                                    style: 'percent',
                                    maximumFractionDigits: 1,
                                  })}
                            </td>
                            <td className="py-2 pe-md">
                              {p.avgJitterMs === null ? '—' : t('ms', { value: p.avgJitterMs })}
                            </td>
                            <td className="py-2">
                              {format.number(p.audioOnlyPercent / 100, { style: 'percent' })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          )}

          <Section title={t('observations')}>
            {session.monitoringLogs.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noObservations')}</p>
            ) : (
              <ol className="space-y-sm">
                {session.monitoringLogs.map((log) => (
                  <li key={log.id} className="rounded-lg border border-rule p-sm">
                    <div className="flex flex-wrap items-center justify-between gap-sm text-body-sm">
                      <span className="text-ink-2">
                        {log.moderatorId === viewer.me.id ? (
                          t('you')
                        ) : (
                          <ShortId id={log.moderatorId} />
                        )}
                        <span className="text-ink-3">
                          {' · '}
                          {clockTime(log.startedAt)}–{clockTime(log.endedAt)}
                        </span>
                      </span>
                      {log.terminated && (
                        <span className="rounded-full bg-danger/10 px-2.5 text-body-sm text-danger">
                          {t('terminated')}
                        </span>
                      )}
                    </div>
                    <p dir="auto" className="mt-xs text-body-sm text-ink-1">
                      <span className="text-ink-3">{t('reasonLabel')} </span>
                      {log.reason}
                    </p>
                    {log.notes && (
                      <p dir="auto" className="mt-xs text-body-sm whitespace-pre-line text-ink-2">
                        {log.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Section>

          {chatLog && (
            <Section title={t('chat')}>
              {chatLog.length === 0 ? (
                <p className="text-body-sm text-ink-3">{t('noChat')}</p>
              ) : (
                <ol className="max-h-96 space-y-xs overflow-y-auto text-body-sm">
                  {chatLog.map((message) => (
                    <li key={message.id} className="grid gap-x-sm sm:grid-cols-[auto_1fr]">
                      <span className="tabular text-ink-3">
                        {clockTime(message.sentAt)}{' '}
                        <span dir="auto" className="text-ink-2">
                          {message.senderName}
                        </span>{' '}
                        ({tChatRole(message.senderRole)})
                      </span>
                      <span dir="auto" className="break-words whitespace-pre-wrap text-ink-1">
                        {message.body}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Section>
          )}

          {session.reschedules.length > 0 && (
            <Section title={t('reschedules')}>
              <ul className="divide-y divide-rule">
                {session.reschedules.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap justify-between gap-sm py-2 text-body-sm"
                  >
                    <span className="text-ink-1">
                      {t(r.mode === 'move' ? 'moveTo' : 'replaceAt', {
                        time: when(r.proposedStartsAt),
                      })}
                    </span>
                    <span className="text-ink-3">{r.status}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="space-y-md">
          {resolvable && (
            <section className="rounded-xl border border-gold/50 bg-paper-raised p-md">
              <h2 className="text-body font-medium text-ink-1">{t('decide')}</h2>
              <p className="mb-md text-body-sm text-ink-3">{t('decideHint')}</p>
              <ResolveForm
                sessionId={session.id}
                disputedStatus={session.dispute?.previousStatus ?? null}
                disputedStatusLabel={
                  session.dispute ? tStatus(session.dispute.previousStatus) : undefined
                }
              />
            </section>
          )}
          <Section title={t('facts')}>
            <dl>
              <Fact term={t('scheduled')}>{when(session.startsAt)}</Fact>
              <Fact term={t('booking')}>
                <ShortId id={session.bookingId} />
              </Fact>
              {session.replacesSessionId && (
                <Fact term={t('replaces')}>
                  <ShortId id={session.replacesSessionId} />
                </Fact>
              )}
              <Fact term={t('created')}>{when(session.createdAt)}</Fact>
              {session.cancelledAt && (
                <Fact term={t('cancelled')}>{when(session.cancelledAt)}</Fact>
              )}
            </dl>
            <div className="mt-sm flex flex-wrap gap-xs">
              <ButtonLink
                href={{
                  pathname: '/admin/monitoring/sessions',
                  query: { teacher: session.teacher.id },
                }}
                variant="ghost"
                size="sm"
              >
                {t('ustadClasses')}
              </ButtonLink>
              <ButtonLink
                href={{
                  pathname: '/admin/monitoring/sessions',
                  query: { student: session.student.id },
                }}
                variant="ghost"
                size="sm"
              >
                {t('learnerClasses')}
              </ButtonLink>
              {viewer.can('audit.read') && (
                <ButtonLink
                  href={{
                    pathname: '/admin/audit',
                    query: { entityType: 'class_session', entityId: session.id },
                  }}
                  variant="ghost"
                  size="sm"
                >
                  {t('auditTrail')}
                </ButtonLink>
              )}
            </div>
          </Section>
        </aside>
      </div>
    </>
  );
}

export default function SessionDetailPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-16 w-96" />
          <div className="grid gap-md lg:grid-cols-[1fr_22rem]">
            <Skeleton className="h-96 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      }
    >
      <Detail params={params} />
    </Suspense>
  );
}
