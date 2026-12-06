import type { Metadata } from 'next';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { StatusPill } from '@/components/teaching/class-list';
import { addDays, dayKeyOf, isDayKey, startOfDay, weekStartOf } from '@/components/teaching/dates';
import { EmptyNote, one, type SearchParams } from '@/components/teaching/filters';
import { Link } from '@/i18n/navigation';
import { listClasses, type ClassSession } from '@/lib/api/classes';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';
import { AreaSkeleton } from '../../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.schedule');
  return { title: t('title') };
}

/** One week of classes (GET /classes?from&to): columns on wide screens, an agenda on phones. */
async function Schedule({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.schedule');
  const tStatus = await getTranslations('classEnums.status');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  const params = await searchParams;
  // Server Component: rendered once per request, so one reading of the clock.
  const now = new Date().getTime();
  const today = dayKeyOf(new Date(now), timeZone);
  const requested = one(params.week);
  const week = weekStartOf(isDayKey(requested) ? requested : today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const classes = await listClasses(
    startOfDay(week, timeZone),
    startOfDay(addDays(week, 7), timeZone),
  );

  const byDay = new Map<string, ClassSession[]>(days.map((d) => [d, []]));
  for (const session of classes) {
    byDay.get(dayKeyOf(new Date(session.startsAt), timeZone))?.push(session);
  }
  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone });
  const dayLabel = (day: string, style: 'short' | 'long') =>
    format.dateTime(new Date(`${day}T12:00:00Z`), {
      weekday: style,
      day: 'numeric',
      month: style === 'long' ? 'long' : 'short',
      timeZone: 'UTC',
    });
  const weekLabel = format.dateTimeRange(
    new Date(`${week}T12:00:00Z`),
    new Date(`${days[6]}T12:00:00Z`),
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    },
  );

  const card = (session: ClassSession) => (
    <Link
      key={session.id}
      href={`/app/ustad/classes/${session.id}`}
      className={cn(
        'block rounded-lg border border-rule bg-paper p-xs text-body-sm transition-colors duration-[250ms] hover:border-green',
        session.status === 'CANCELLED' && 'opacity-60',
      )}
    >
      <span className="block tabular font-medium text-ink-1">
        {time(session.startsAt)}–{time(session.endsAt)}
      </span>
      <span className="block truncate text-ink-2" dir="auto">
        {session.student.fullName}
      </span>
      <span className="mt-1 block">
        <StatusPill status={session.status} label={tStatus(session.status)} />
      </span>
    </Link>
  );

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <nav aria-label={t('weekNav')} className="flex items-center gap-xs">
            <ButtonLink
              href={`/app/ustad/schedule?week=${addDays(week, -7)}`}
              variant="outline"
              size="icon"
              aria-label={t('previous')}
            >
              <ChevronLeftIcon aria-hidden="true" className="rtl:rotate-180" />
            </ButtonLink>
            <ButtonLink href="/app/ustad/schedule" variant="ghost" size="sm">
              {t('thisWeek')}
            </ButtonLink>
            <ButtonLink
              href={`/app/ustad/schedule?week=${addDays(week, 7)}`}
              variant="outline"
              size="icon"
              aria-label={t('next')}
            >
              <ChevronRightIcon aria-hidden="true" className="rtl:rotate-180" />
            </ButtonLink>
          </nav>
        }
      />
      <p className="-mt-md mb-md tabular text-body text-ink-2" aria-live="polite">
        {weekLabel}
        <span className="text-ink-3"> · {t('count', { count: classes.length })}</span>
      </p>

      {classes.length === 0 && (
        <div className="mb-md">
          <EmptyNote title={t('empty')}>{t('emptyBody')}</EmptyNote>
        </div>
      )}

      {/* Wide screens: one column per day. */}
      <ol className="hidden gap-xs lg:grid lg:grid-cols-7">
        {days.map((day) => (
          <li
            key={day}
            className={cn(
              'min-h-40 rounded-xl border border-rule bg-paper-raised p-xs',
              day === today && 'border-green ring-1 ring-green/30',
            )}
          >
            <h2
              className={cn(
                'mb-xs px-1 text-label text-ink-3',
                day === today && 'font-medium text-green',
              )}
              aria-current={day === today ? 'date' : undefined}
            >
              {dayLabel(day, 'short')}
            </h2>
            <div className="space-y-xs">{byDay.get(day)?.map(card)}</div>
          </li>
        ))}
      </ol>

      {/* Phones and tablets: an agenda of the days that have classes. */}
      <ol className="space-y-md lg:hidden">
        {days
          .filter((day) => (byDay.get(day)?.length ?? 0) > 0)
          .map((day) => (
            <li key={day}>
              <h2
                className={cn(
                  'mb-xs text-body-sm font-medium text-ink-2',
                  day === today && 'text-green',
                )}
                aria-current={day === today ? 'date' : undefined}
              >
                {dayLabel(day, 'long')}
              </h2>
              <div className="grid gap-xs sm:grid-cols-2">{byDay.get(day)?.map(card)}</div>
            </li>
          ))}
      </ol>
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
