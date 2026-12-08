import { ArrowUpRightIcon, MegaphoneIcon, PinIcon } from 'lucide-react';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { learnerOptions } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listMyAnnouncements } from '@/lib/api/announcements';
import { getStudentOverview } from '@/lib/api/lms';
import type { MyAnnouncement, StudentOverview } from '@/lib/api/lms-shared';
import type { Viewer } from '@/lib/auth/viewer';
import { LessonCard } from './lesson-card';

/**
 * Announcements from the academy and, per learner, today's Sabaq (or the next
 * one), attendance and revision due (PRD §16). Each part says plainly when
 * there is nothing.
 */
async function Extras({ viewer }: { viewer: Viewer }) {
  const t = await getTranslations('lms.home');
  const format = await getFormatter();
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);
  const options = await learnerOptions(viewer);
  const [announcements, overviews] = await Promise.all([
    listMyAnnouncements(locale).catch((): MyAnnouncement[] => []),
    Promise.all(
      options.map(async (option) => ({
        option,
        overview: await getStudentOverview(option.id, zone).catch(
          (): StudentOverview | null => null,
        ),
      })),
    ),
  ]);
  const showName = options.length > 1;
  const pct = (bp: number) =>
    format.number(bp / 10000, { style: 'percent', maximumFractionDigits: 0 });

  return (
    <>
      {announcements.length > 0 && (
        <section
          aria-labelledby="announcements-title"
          className="rounded-xl border border-rule bg-paper-raised p-md"
        >
          <h2
            id="announcements-title"
            className="mb-sm flex items-center gap-xs text-body font-medium text-ink-1"
          >
            <MegaphoneIcon aria-hidden="true" className="size-4 text-gold-ink" />
            {t('announcements')}
          </h2>
          <ul className="divide-y divide-rule">
            {announcements.slice(0, 4).map((a) => (
              <li key={a.id} className="space-y-1 py-sm first:pt-0 last:pb-0">
                <p className="flex items-start gap-xs text-body-sm font-medium text-ink-1">
                  {a.pinned && (
                    <PinIcon
                      aria-label={t('pinned')}
                      className="mt-0.5 size-3.5 shrink-0 text-gold-ink"
                    />
                  )}
                  <span dir="auto">{a.title}</span>
                </p>
                <p dir="auto" className="line-clamp-4 text-body-sm whitespace-pre-line text-ink-2">
                  {a.body}
                </p>
                {a.publishedAt && <p className="text-label text-ink-3">{z.date(a.publishedAt)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {overviews.length > 0 && (
        <section aria-labelledby="sabaq-title" className="space-y-sm">
          <h2 id="sabaq-title" className="sr-only">
            {t('todayTitle')}
          </h2>
          <ul className="grid gap-md md:grid-cols-2">
            {overviews.map(({ option, overview }) => {
              const query = { student: option.id };
              const due = overview ? overview.revision.overdue + overview.revision.dueToday : 0;
              return (
                <li
                  key={option.id}
                  className="space-y-sm rounded-xl border border-rule bg-paper-raised p-md"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-sm">
                    <p className="label-caps text-gold-ink">
                      {showName
                        ? t('todayFor', { name: option.self ? t('you') : option.name })
                        : t('todayTitle')}
                    </p>
                    <Link
                      href={{ pathname: '/app/lessons', query }}
                      className="inline-flex items-center gap-1 text-body-sm text-green underline-offset-4 hover:underline"
                    >
                      {t('allLessons')}
                      <ArrowUpRightIcon aria-hidden="true" className="size-3.5 rtl:-scale-x-100" />
                    </Link>
                  </div>
                  {!overview ? (
                    <p className="text-body-sm text-ink-3">{t('loadError')}</p>
                  ) : overview.todayLesson ? (
                    <LessonCard item={overview.todayLesson} z={z} emphasis />
                  ) : overview.nextLesson ? (
                    <>
                      <p className="text-body-sm text-ink-3">{t('noToday')}</p>
                      <LessonCard item={overview.nextLesson} z={z} />
                    </>
                  ) : (
                    <p className="text-body-sm text-ink-3">{t('noLesson')}</p>
                  )}
                  {overview && (
                    <ul className="flex flex-wrap gap-x-md gap-y-1 text-body-sm text-ink-2">
                      {overview.nextClass && (
                        <li>{t('nextClass', { when: z.dateTime(overview.nextClass.startsAt) })}</li>
                      )}
                      {overview.attendance.attendanceRateBp !== null && (
                        <li>
                          {t('attendance', {
                            rate: pct(overview.attendance.attendanceRateBp),
                            streak: overview.attendance.currentStreak,
                          })}
                        </li>
                      )}
                      {due > 0 && (
                        <li className="text-gold-ink">{t('revisionDue', { count: due })}</li>
                      )}
                      {overview.openHomework > 0 && (
                        <li>{t('homework', { count: overview.openHomework })}</li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

export function LearnerHomeExtras({ viewer }: { viewer: Viewer }) {
  return (
    <Suspense
      fallback={
        <div aria-hidden="true" className="grid gap-md md:grid-cols-2">
          <Skeleton className="block h-40 rounded-xl" />
          <Skeleton className="block h-40 rounded-xl" />
        </div>
      }
    >
      <Extras viewer={viewer} />
    </Suspense>
  );
}
