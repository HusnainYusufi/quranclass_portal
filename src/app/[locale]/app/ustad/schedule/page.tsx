import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { calendarRange, parseView } from '@/components/scheduling/calendar-range';
import { ClassCalendar } from '@/components/scheduling/class-calendar';
import { dayKeyOf } from '@/components/teaching/dates';
import { one, type SearchParams } from '@/components/teaching/filters';
import { ButtonLink } from '@/components/ui/button-link';
import { listClasses } from '@/lib/api/classes';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.schedule');
  return { title: t('title') };
}

/**
 * The Ustad's classes by day, week or month (GET /classes?from&to), in their
 * own zone. `?week=YYYY-MM-DD` from older links still opens that week.
 */
async function Schedule({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.schedule');
  const tScheduling = await getTranslations('scheduling.calendar');
  const timeZone = viewer.me.timezone;
  const params = await searchParams;
  const today = dayKeyOf(new Date(), timeZone);
  const legacyWeek = one(params.week);
  const view = parseView(one(params.view)) ?? 'week';
  const range = calendarRange(view, one(params.date) ?? legacyWeek, today, timeZone);
  const classes = await listClasses(range.from, range.to);

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <ButtonLink href="/app/ustad/availability" variant="outline" size="sm">
            {tScheduling('availability')}
          </ButtonLink>
        }
      />
      <ClassCalendar
        items={classes.map((session) => ({
          id: session.id,
          startsAt: session.startsAt,
          endsAt: session.endsAt,
          status: session.status,
          title: session.student.fullName,
          href: `/app/ustad/classes/${session.id}`,
        }))}
        range={range}
        today={today}
        timeZone={timeZone}
        basePath="/app/ustad/schedule"
      />
    </>
  );
}

export default function SchedulePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <Schedule searchParams={searchParams} />
    </Suspense>
  );
}
