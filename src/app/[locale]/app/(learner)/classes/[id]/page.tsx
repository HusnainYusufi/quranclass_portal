import { EyeIcon, LifeBuoyIcon, ShieldCheckIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { answerRescheduleAction } from '@/app/[locale]/app/(learner)/classes/actions';
import { PageHeader } from '@/components/app/page-header';
import { OutcomeSection } from '@/components/classroom/outcome-section';
import { ClassAssessment } from '@/components/lms/class-assessment';
import { requireMember } from '@/components/learner/access';
import { ActionButton } from '@/components/learner/action-button';
import { JoinButton } from '@/components/learner/classes/join-button';
import { ReportDialog } from '@/components/learner/classes/report-dialog';
import { RescheduleDialog } from '@/components/learner/classes/reschedule-dialog';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { RescheduleStatusPill, SessionStatusPill } from '@/components/learner/status-pill';
import { ButtonLink } from '@/components/ui/button-link';
import { UstadPhoto } from '@/components/ustad/ustad-photo';
import { Link } from '@/i18n/navigation';
import {
  getClass,
  listReschedules,
  type RescheduleView,
  type SessionView,
} from '@/lib/api/bookings';
import { isNotFound } from '@/lib/api/errors';
import { getTeacher } from '@/lib/api/teachers';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.class');
  return { title: t('metaTitle') };
}

/** Mirrors the API: a booked class can move; one the Ustad missed can be made up. */
function rescheduleMode(session: SessionView): 'move' | 'replacement' | null {
  if (session.status === 'SCHEDULED') return 'move';
  if (session.status === 'USTAD_NO_SHOW' || session.status === 'INTERRUPTED') {
    return session.role === 'USTAD' ? null : 'replacement';
  }
  return null;
}

function minutes(seconds: number | null): number {
  return Math.max(0, Math.round((seconds ?? 0) / 60));
}

async function ClassDetail({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireMember();
  const t = await getTranslations('learner.class');
  const tClasses = await getTranslations('learner.classes');
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);

  let session: SessionView;
  try {
    session = await getClass(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  const mode = rescheduleMode(session);
  const [reschedules, teacher] = await Promise.all([
    listReschedules(id).catch((): RescheduleView[] => []),
    mode ? getTeacher(session.teacher.id).catch(() => null) : null,
  ]);
  const pending = reschedules.find((r) => r.status === 'PENDING') ?? null;
  const decided = reschedules.filter((r) => r.status !== 'PENDING');
  const now = new Date();
  const isUstad = session.role === 'USTAD';
  const attendance = session.attendance;
  const other = isUstad ? session.student.fullName : session.teacher.displayName;

  return (
    <>
      <PageHeader
        eyebrow={t(`eyebrow.${session.kind}`)}
        title={z.longDate(session.startsAt)}
        actions={<SessionStatusPill status={session.status} />}
      />
      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-md">
          <section className="flex flex-wrap items-center justify-between gap-md rounded-xl border border-rule bg-paper-raised p-md">
            <div className="space-y-0.5">
              <p className="tabular text-h3 font-medium text-ink-1">
                {tClasses('timeRange', {
                  start: z.time(session.startsAt),
                  end: z.time(session.endsAt),
                })}
              </p>
              <p className="text-body-sm text-ink-3">
                {t('duration', { count: session.durationMinutes })} ·{' '}
                {tClasses('timesIn', { zone })}
              </p>
            </div>
            <JoinButton
              sessionId={session.id}
              status={session.status}
              joinOpensAt={session.joinOpensAt}
              joinClosesAt={session.joinClosesAt}
              viewerTimezone={zone}
              renderedAt={now.toISOString()}
              size="lg"
            />
          </section>

          {pending && (
            <section
              aria-labelledby="move-title"
              className="space-y-sm rounded-xl border border-gold/50 bg-gold-tint p-md"
            >
              <h2 id="move-title" className="text-body font-medium text-ink-1">
                {pending.requestedByMe
                  ? t('movePendingMine', { name: other })
                  : t('movePendingTheirs', { name: other })}
              </h2>
              <p className="tabular text-body text-ink-1">
                {t('moveTo', { time: z.dateTime(pending.proposedStartsAt) })}
              </p>
              {pending.reason && (
                <p className="text-body-sm text-ink-2" dir="auto">
                  “{pending.reason}”
                </p>
              )}
              <div className="flex flex-wrap gap-sm">
                {pending.requestedByMe ? (
                  <ActionButton
                    action={answerRescheduleAction.bind(null, pending.id, 'cancel')}
                    done={t('moveCancelled')}
                    variant="outline"
                  >
                    {t('moveCancel')}
                  </ActionButton>
                ) : (
                  <>
                    <ActionButton
                      action={answerRescheduleAction.bind(null, pending.id, 'accept')}
                      done={t('moveAccepted')}
                      variant="default"
                    >
                      {t('moveAccept')}
                    </ActionButton>
                    <ActionButton
                      action={answerRescheduleAction.bind(null, pending.id, 'decline')}
                      done={t('moveDeclined')}
                      confirm={{
                        title: t('moveDeclineTitle'),
                        body: t('moveDeclineBody'),
                        action: t('moveDecline'),
                      }}
                    >
                      {t('moveDecline')}
                    </ActionButton>
                  </>
                )}
              </div>
            </section>
          )}

          {session.cancelReason && (
            <Section title={t('cancelled')}>
              <p className="text-body-sm text-ink-2" dir="auto">
                {session.cancelReason}
              </p>
            </Section>
          )}

          {attendance && (attendance.startedAt || attendance.finalizedAt) && (
            <Section title={t('attendance')}>
              <dl className="grid gap-sm text-body-sm sm:grid-cols-2">
                <div>
                  <dt className="text-ink-3">{t('ustadJoined')}</dt>
                  <dd className="tabular text-ink-1">
                    {attendance.teacherJoinedAt
                      ? z.time(attendance.teacherJoinedAt)
                      : t('notJoined')}
                    {minutes(attendance.teacherLateSeconds) > 0 &&
                      ` · ${t('late', { count: minutes(attendance.teacherLateSeconds) })}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-3">{t('learnerJoined')}</dt>
                  <dd className="tabular text-ink-1">
                    {attendance.studentJoinedAt
                      ? z.time(attendance.studentJoinedAt)
                      : t('notJoined')}
                    {minutes(attendance.studentLateSeconds) > 0 &&
                      ` · ${t('late', { count: minutes(attendance.studentLateSeconds) })}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-3">{t('together')}</dt>
                  <dd className="tabular text-ink-1">
                    {t('minutes', { count: minutes(attendance.overlapSeconds) })}
                  </dd>
                </div>
                {attendance.interruptions > 0 && (
                  <div>
                    <dt className="text-ink-3">{t('interruptions')}</dt>
                    <dd className="tabular text-ink-1">{attendance.interruptions}</dd>
                  </div>
                )}
              </dl>
            </Section>
          )}

          <OutcomeSection
            sessionId={session.id}
            earlyEnd={session.earlyEnd}
            dispute={session.dispute}
            disputeUntil={session.disputeUntil}
            timeZone={zone}
          />

          {!isUstad && <ClassAssessment sessionId={session.id} timeZone={zone} />}

          {(mode || decided.length > 0) && (
            <Section
              title={t('changes')}
              action={
                mode && !pending && teacher ? (
                  <RescheduleDialog
                    sessionId={session.id}
                    teacherId={session.teacher.id}
                    teacherTimezone={teacher.timezone}
                    viewerTimezone={zone}
                    durationMinutes={session.durationMinutes}
                    mode={mode}
                    ustadName={session.teacher.displayName}
                  />
                ) : null
              }
            >
              {mode && !pending && (
                <p className="text-body-sm text-ink-2">
                  {mode === 'move' ? t('moveHint') : t('replacementHint')}
                </p>
              )}
              {decided.length > 0 && (
                <ol className="mt-sm divide-y divide-rule">
                  {decided.map((request) => (
                    <li
                      key={request.id}
                      className="flex flex-wrap items-center justify-between gap-sm py-xs text-body-sm"
                    >
                      <span className="text-ink-2">
                        {request.requestedByMe ? t('youAsked') : t('theyAsked', { name: other })}{' '}
                        <span className="tabular text-ink-1">
                          {z.dateTime(request.proposedStartsAt)}
                        </span>
                      </span>
                      <RescheduleStatusPill status={request.status} />
                    </li>
                  ))}
                </ol>
              )}
            </Section>
          )}
        </div>

        <aside className="space-y-md">
          <Section title={isUstad ? t('learner') : t('ustad')}>
            <div className="flex items-center gap-sm">
              {!isUstad && (
                <UstadPhoto
                  name={session.teacher.displayName}
                  photoUrl={session.teacher.photoUrl}
                  className="size-11"
                />
              )}
              <div className="min-w-0">
                <p className="truncate text-body font-medium text-ink-1" dir="auto">
                  {other}
                </p>
                {!isUstad && (
                  <p className="truncate text-body-sm text-ink-3" dir="auto">
                    {t('forLearner', { name: session.student.fullName })}
                  </p>
                )}
              </div>
            </div>
            {!isUstad && (
              <div className="mt-sm flex flex-wrap gap-xs">
                <ButtonLink href={`/app/bookings/${session.bookingId}`} variant="outline" size="sm">
                  {t('openBooking')}
                </ButtonLink>
              </div>
            )}
          </Section>
          {session.replacesSessionId && (
            <Section title={t('replacement')}>
              <Link
                href={`/app/classes/${session.replacesSessionId}`}
                className="text-body-sm font-medium text-green underline-offset-4 hover:underline"
              >
                {t('replacesLink')}
              </Link>
            </Section>
          )}
          <Section title={t('safetyTitle')}>
            <p className="flex gap-xs text-body-sm text-ink-2">
              <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-green" />
              {t('safetyBody')}
            </p>
            {session.observerPresent && (
              <p className="mt-xs flex gap-xs text-body-sm text-ink-2">
                <EyeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
                {t('observer')}
              </p>
            )}
          </Section>
          <Section title={t('help')}>
            <p className="mb-sm text-body-sm text-ink-2">{t('helpBody')}</p>
            <div className="flex flex-wrap items-center gap-xs">
              <ReportDialog sessionId={session.id} />
              <Link
                href={`/app/support/new?session=${session.id}&booking=${session.bookingId}`}
                className="inline-flex min-h-9 items-center gap-xs px-xs text-body-sm text-ink-2 underline-offset-4 hover:text-ink-1 hover:underline"
              >
                <LifeBuoyIcon aria-hidden="true" className="size-4" />
                {t('contact')}
              </Link>
            </div>
          </Section>
        </aside>
      </div>
    </>
  );
}

export default function ClassPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ClassDetail params={params} />
    </Suspense>
  );
}
