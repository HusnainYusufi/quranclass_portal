import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { ClassRow } from '@/components/learner/classes/class-row';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { dateInZone } from '@/components/learner/zoned-format';
import { calendarRange, parseView } from '@/components/scheduling/calendar-range';
import { ClassCalendar } from '@/components/scheduling/class-calendar';
import type { CalendarView } from '@/lib/api/scheduling-shared';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { listClasses, listUpcomingClasses, type SessionView } from '@/lib/api/bookings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.classes');
  return { title: t('metaTitle') };
}

/** GET /classes allows 62 days at most; history shows the last 60. */
const HISTORY_DAYS = 60;

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-sm">
        <h2 className="text-body font-medium text-ink-1">{title}</h2>
        {hint && <p className="text-body-sm text-ink-3">{hint}</p>}
      </div>
      <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
        {children}
      </ul>
    </section>
  );
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

/** List or calendar, and the time-off page, from the page header. */
async function HeaderActions({ view }: { view: CalendarView | null }) {
  const t = await getTranslations('scheduling.calendar');
  return (
    <nav aria-label={t('layoutNav')} className="flex flex-wrap gap-xs">
      <ButtonLink href="/app/classes" variant={view ? 'ghost' : 'outline'} size="sm">
        {t('list')}
      </ButtonLink>
      <ButtonLink href="/app/classes?view=week" variant={view ? 'outline' : 'ghost'} size="sm">
        {t('calendar')}
      </ButtonLink>
      <ButtonLink href="/app/time-off" variant="ghost" size="sm">
        {t('timeOff')}
      </ButtonLink>
    </nav>
  );
}

/**
 * Day, week and month calendars of every class the viewer can see: their
 * own, or all their children's for a parent (GET /classes covers both).
 */
async function LearnerCalendar({
  view,
  date,
  zone,
}: {
  view: CalendarView;
  date: string | undefined;
  zone: string;
}) {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.classes');
  const today = dateInZone(new Date(), zone);
  const range = calendarRange(view, date, today, zone);
  const header = (
    <PageHeader eyebrow={t('eyebrow')} title={t('title')} actions={<HeaderActions view={view} />} />
  );
  let sessions: SessionView[];
  try {
    sessions = await listClasses(range.from.toISOString(), range.to.toISOString());
  } catch {
    return (
      <>
        {header}
        <LoadError />
      </>
    );
  }
  const learners = await learnerOptions(viewer);
  const showLearner = learners.length > 1;
  return (
    <>
      {header}
      <ClassCalendar
        items={sessions.map((session) => ({
          id: session.id,
          startsAt: session.startsAt,
          endsAt: session.endsAt,
          status: session.status,
          title: showLearner
            ? `${session.student.fullName} · ${session.teacher.displayName}`
            : session.teacher.displayName,
          href: `/app/classes/${session.id}`,
        }))}
        range={range}
        today={today}
        timeZone={zone}
        basePath="/app/classes"
      />
    </>
  );
}

async function Classes({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.classes');
  const zone = viewer.me.timezone;
  const params = await searchParams;
  const view = parseView(first(params.view));
  if (view) return <LearnerCalendar view={view} date={first(params.date)} zone={zone} />;
  const header = (
    <PageHeader eyebrow={t('eyebrow')} title={t('title')} actions={<HeaderActions view={null} />} />
  );
  const now = new Date();
  const from = new Date(now.getTime() - HISTORY_DAYS * 24 * 60 * 60 * 1000);

  let upcoming: SessionView[];
  let past: SessionView[];
  try {
    const [next, recent] = await Promise.all([
      listUpcomingClasses(30),
      listClasses(from.toISOString(), now.toISOString()),
    ]);
    upcoming = next;
    const upcomingIds = new Set(next.map((s) => s.id));
    past = recent
      .filter((s) => !upcomingIds.has(s.id) && new Date(s.endsAt) <= now)
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  } catch {
    return (
      <>
        {header}
        <LoadError />
      </>
    );
  }
  const learners = await learnerOptions(viewer);
  const showLearner = learners.length > 1;
  const renderedAt = now.toISOString();

  if (upcoming.length === 0 && past.length === 0) {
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
        <Group title={t('upcoming')} hint={t('timesIn', { zone })}>
          {upcoming.length > 0 ? (
            upcoming.map((session) => (
              <ClassRow
                key={session.id}
                session={session}
                viewerTimezone={zone}
                renderedAt={renderedAt}
                showLearner={showLearner}
                joinable
              />
            ))
          ) : (
            <li className="p-md text-body-sm text-ink-3">{t('noUpcoming')}</li>
          )}
        </Group>
        {past.length > 0 && (
          <Group title={t('history')} hint={t('historyHint', { days: HISTORY_DAYS })}>
            {past.map((session) => (
              <ClassRow
                key={session.id}
                session={session}
                viewerTimezone={zone}
                renderedAt={renderedAt}
                showLearner={showLearner}
              />
            ))}
          </Group>
        )}
      </div>
    </>
  );
}

export default function ClassesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Classes searchParams={searchParams} />
    </Suspense>
  );
}
