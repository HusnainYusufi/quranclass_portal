import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { ClassRow } from '@/components/learner/classes/class-row';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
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

async function Classes() {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.classes');
  const zone = viewer.me.timezone;
  const header = <PageHeader eyebrow={t('eyebrow')} title={t('title')} />;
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

export default function ClassesPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Classes />
    </Suspense>
  );
}
