import type { Metadata } from 'next';
import { ArrowRightIcon, VideoIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { unstable_rethrow } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { ClassList } from '@/components/teaching/class-list';
import { addDays, dayKeyOf, startOfDay } from '@/components/teaching/dates';
import { optional } from '@/components/teaching/load';
import { AgreementCard } from '@/components/ustad-profile/agreement-card';
import { Link } from '@/i18n/navigation';
import { getOwnTeacherProfile } from '@/lib/api/applications';
import { listClasses, listUpcomingClasses, type ClassSession } from '@/lib/api/classes';
import { getEarningsSummary } from '@/lib/api/earnings';
import { isNotFound } from '@/lib/api/errors';
import { getOwnAvailability, listIncomingRequests } from '@/lib/api/teaching';
import type { OwnTeacherProfile } from '@/lib/api/types';
import { listTaughtLearners } from '@/lib/api/ustad-lifecycle';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';
import { AreaSkeleton } from '../area-skeleton';
import { Greeting } from '../greeting';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.ustad');
  return { title: t('metaTitle') };
}

async function loadProfile(): Promise<OwnTeacherProfile | null> {
  try {
    return await getOwnTeacherProfile();
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) return null;
    throw error;
  }
}

function Section({
  title,
  href,
  linkLabel,
  className,
  children,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('rounded-xl border border-rule bg-paper-raised p-md', className)}>
      <header className="mb-sm flex items-baseline justify-between gap-sm">
        <h2 className="text-body font-medium text-ink-1">{title}</h2>
        {href && linkLabel && (
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-body-sm text-green underline-offset-4 hover:underline"
          >
            {linkLabel}
            <ArrowRightIcon aria-hidden="true" className="size-3.5 rtl:rotate-180" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-sm text-body-sm text-ink-3">
      <span aria-hidden="true" className="mt-2 block size-1.5 shrink-0 rotate-45 bg-gold" />
      {children}
    </p>
  );
}

/** The calendar view carries the assessment state of each class (backend SessionView). */
type SessionWithAssessment = ClassSession & {
  assessmentStatus?: 'NONE' | 'DRAFT' | 'SUBMITTED' | 'REVIEWED';
};

/** How far back the overview looks for classes still waiting for an assessment. */
const ASSESSMENT_LOOKBACK_DAYS = 60;
const ASSESSMENTS_SHOWN = 6;

/**
 * Finished classes without a submitted assessment, oldest first, from one
 * calendar read (no per-class calls). The API calendar allows 62 days.
 */
function assessmentsDue(classes: ClassSession[]): ClassSession[] {
  return (classes as SessionWithAssessment[]).filter(
    (c) =>
      (c.status === 'COMPLETED' || c.status === 'INTERRUPTED') &&
      (c.assessmentStatus === 'NONE' || c.assessmentStatus === 'DRAFT'),
  );
}

/** The Ustad's day: today's classes with Join, then what needs an answer. */
async function UstadHome() {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('app.ustad');
  const tHome = await getTranslations('teaching.home');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  const profile = await loadProfile();

  // Server Component: rendered once per request, so one reading of the clock.
  const now = new Date().getTime();
  const today = dayKeyOf(new Date(now), timeZone);
  const dayStart = startOfDay(today, timeZone);
  const dayEnd = startOfDay(addDays(today, 1), timeZone);
  const lookback = startOfDay(addDays(today, -ASSESSMENT_LOOKBACK_DAYS), timeZone);

  const [todays, recent, upcoming, requests, summary, availability, learners] = await Promise.all([
    optional(() => listClasses(dayStart, dayEnd)),
    optional(() => listClasses(lookback, dayStart)),
    optional(() => listUpcomingClasses(3)),
    optional(() => listIncomingRequests({ status: 'PENDING', limit: 5 })),
    optional(() => getEarningsSummary()),
    optional(() => getOwnAvailability()),
    optional(() => listTaughtLearners()),
  ]);
  const due = assessmentsDue([...(recent ?? []), ...(todays ?? [])]);
  const currentLearners = learners?.filter((l) => l.status === 'ACTIVE') ?? [];
  const tOverview = await getTranslations('lifecycle.overview');

  const next = upcoming?.find((c) => new Date(c.endsAt).getTime() > now) ?? null;
  const money = (minor: number, currency: string) =>
    format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
  const weeklyMinutes = (availability?.windows ?? []).reduce(
    (sum, w) => sum + (w.endMinute - w.startMinute),
    0,
  );

  return (
    <>
      <Greeting viewer={viewer} eyebrow={t('eyebrow')} />
      {profile?.status === 'PENDING_AGREEMENT' && (
        <div className="mb-lg">
          <AgreementCard version={profile.agreementVersion} />
        </div>
      )}
      {profile && profile.status === 'ACTIVE' && !profile.acceptingBookings && (
        <p
          role="status"
          className="mb-lg flex flex-wrap items-center justify-between gap-sm rounded-xl border border-gold/50 bg-gold-tint px-md py-sm text-body-sm text-ink-1"
        >
          {t('pausedBanner')}
          <ButtonLink href="/app/ustad/profile" variant="link">
            {t('profileLink')}
          </ButtonLink>
        </p>
      )}

      {next && (
        <section
          aria-labelledby="next-title"
          className="mb-lg grid gap-md overflow-hidden rounded-2xl bg-green p-lg text-on-green motion-safe:animate-[fade-up_450ms_ease-out_both] sm:grid-cols-[1fr_auto] sm:items-end"
        >
          <div className="space-y-xs">
            <p id="next-title" className="label-caps opacity-80">
              {tHome('nextClass')}
            </p>
            <p className="headline text-h2" dir="auto">
              {next.student.fullName}
            </p>
            <p className="tabular text-body opacity-90">
              {format.dateTime(new Date(next.startsAt), {
                weekday: 'long',
                hour: 'numeric',
                minute: '2-digit',
                timeZone,
              })}
              {' · '}
              {format.relativeTime(new Date(next.startsAt), now)}
            </p>
          </div>
          <div className="flex flex-wrap gap-sm">
            <ButtonLink
              href={`/classroom/${next.id}`}
              size="lg"
              variant="secondary"
              className="bg-paper text-green hover:bg-paper-raised"
            >
              <VideoIcon aria-hidden="true" />
              {tHome('openRoom')}
            </ButtonLink>
            <ButtonLink
              href={`/app/ustad/classes/${next.id}`}
              size="lg"
              variant="ghost"
              className="text-on-green hover:bg-on-green/10 hover:text-on-green"
            >
              {tHome('prepare')}
            </ButtonLink>
          </div>
        </section>
      )}

      <div className="grid gap-md md:grid-cols-2 xl:grid-cols-3">
        <Section
          title={t('today')}
          href="/app/ustad/schedule"
          linkLabel={tHome('fullSchedule')}
          className="md:col-span-2"
        >
          {todays && todays.length > 0 ? (
            <ClassList classes={todays} timeZone={timeZone} now={now} />
          ) : (
            <Empty>{t('todayEmpty')}</Empty>
          )}
        </Section>

        <Section title={t('requests')} href="/app/ustad/requests" linkLabel={tHome('allRequests')}>
          {requests && requests.items.length > 0 ? (
            <ul className="space-y-xs">
              {requests.items.map((request) => (
                <li
                  key={request.id}
                  className="flex items-baseline justify-between gap-sm text-body-sm"
                >
                  <span className="truncate text-ink-1" dir="auto">
                    {request.student.name}
                  </span>
                  <span className="shrink-0 text-ink-3">
                    {tHome('expires', {
                      when: format.relativeTime(new Date(request.expiresAt), now),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{t('requestsEmpty')}</Empty>
          )}
        </Section>

        <Section title={t('assessments')}>
          {due.length > 0 ? (
            <>
              <p className="mb-xs tabular text-body-sm text-ink-2">
                {tOverview('assessmentsCount', { count: due.length })}
              </p>
              <ul className="space-y-xs">
                {due.slice(0, ASSESSMENTS_SHOWN).map((session) => (
                  <li key={session.id}>
                    <Link
                      href={`/app/ustad/classes/${session.id}#assessment`}
                      className="flex items-baseline justify-between gap-sm text-body-sm text-ink-1 underline-offset-4 hover:underline"
                    >
                      <span className="truncate" dir="auto">
                        {session.student.fullName}
                      </span>
                      <span className="shrink-0 text-ink-3">
                        {format.dateTime(new Date(session.startsAt), {
                          weekday: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                          timeZone,
                        })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {due.length > ASSESSMENTS_SHOWN && (
                <p className="mt-xs text-body-sm text-ink-3">
                  {tOverview('assessmentsMore', { count: due.length - ASSESSMENTS_SHOWN })}
                </p>
              )}
            </>
          ) : (
            <Empty>{t('assessmentsEmpty')}</Empty>
          )}
        </Section>

        <Section title={t('earnings')} href="/app/ustad/earnings" linkLabel={tHome('openEarnings')}>
          {summary && summary.pendingMinor + summary.availableMinor + summary.paidMinor > 0 ? (
            <dl className="grid grid-cols-2 gap-sm">
              <div>
                <dt className="text-label text-ink-3">{tHome('available')}</dt>
                <dd className="tabular text-h3 font-semibold text-green">
                  {money(summary.availableMinor, summary.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-label text-ink-3">{tHome('pending')}</dt>
                <dd className="tabular text-h3 font-semibold text-ink-1">
                  {money(summary.pendingMinor, summary.currency)}
                </dd>
              </div>
            </dl>
          ) : (
            <Empty>{t('earningsEmpty')}</Empty>
          )}
        </Section>

        <Section
          title={t('availability')}
          href="/app/ustad/availability"
          linkLabel={tHome('editAvailability')}
        >
          {weeklyMinutes > 0 ? (
            <p className="text-body-sm text-ink-2">
              {tHome('weeklyHours', {
                hours: Math.round((weeklyMinutes / 60) * 10) / 10,
                windows: availability?.windows.length ?? 0,
              })}
            </p>
          ) : (
            <Empty>{t('availabilityEmpty')}</Empty>
          )}
        </Section>

        <Section title={t('students')} href="/app/ustad/students" linkLabel={tHome('allStudents')}>
          {learners === null ? (
            <p className="text-body-sm text-ink-3">{tHome('studentsBody')}</p>
          ) : currentLearners.length > 0 ? (
            <div className="space-y-xs">
              <p className="flex items-baseline gap-xs">
                <span className="tabular text-h2 font-semibold text-green">
                  {format.number(currentLearners.length)}
                </span>
                <span className="text-body-sm text-ink-2">
                  {tOverview('currentStudents', { count: currentLearners.length })}
                </span>
              </p>
              <ul className="space-y-0.5 text-body-sm">
                {currentLearners.slice(0, 4).map((learner) => (
                  <li
                    key={learner.studentId}
                    className="flex items-baseline justify-between gap-sm"
                  >
                    <Link
                      href={`/app/ustad/students/${learner.studentId}`}
                      className="truncate text-ink-1 underline-offset-4 hover:underline"
                      dir="auto"
                    >
                      {learner.fullName}
                    </Link>
                    {learner.nextClass && (
                      <span className="shrink-0 text-ink-3">
                        {format.relativeTime(new Date(learner.nextClass.startsAt), now)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {learners.length > currentLearners.length && (
                <p className="text-body-sm text-ink-3">
                  {tOverview('formerStudents', {
                    count: learners.length - currentLearners.length,
                  })}
                </p>
              )}
            </div>
          ) : (
            <Empty>{tOverview('noStudents')}</Empty>
          )}
        </Section>
      </div>
    </>
  );
}

export default function UstadPage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <UstadHome />
    </Suspense>
  );
}
