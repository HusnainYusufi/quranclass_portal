import type { Metadata } from 'next';
import { ChevronRightIcon, MapPinIcon, VideoIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ApplicationStatusBadge } from '@/components/admin/status-badge';
import { PageHeader } from '@/components/app/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listApplications } from '@/lib/api/admin';
import { listInterviews } from '@/lib/api/admin-ustads';
import type { ApplicationStatus, ApplicationSummary } from '@/lib/api/types';
import type { AdminInterview } from '@/lib/api/ustad-lifecycle-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const VIEWS = ['upcoming', 'past'] as const;
type View = (typeof VIEWS)[number];

const STAGES: { status: ApplicationStatus; key: 'toSchedule' | 'toDecide' }[] = [
  { status: 'UNDER_REVIEW', key: 'toSchedule' },
  { status: 'INTERVIEW_COMPLETED', key: 'toDecide' },
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('interviews') };
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Interview desk (PRD §6, §18): the interview schedule with interviewer
 * names, "my interviews" for a Teacher Interviewer, and the applications
 * waiting for an interview or a decision. Scheduling, scoring and
 * cancelling happen on each application.
 */
async function Desk({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('interviews.manage')) return <Forbidden title={tAdmin('interviews')} />;
  const t = await getTranslations('lifecycle.desk');
  const tMode = await getTranslations('enums.interviewMode');
  const tStatus = await getTranslations('enums.interviewStatus');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  const params = await searchParams;
  const view: View = VIEWS.find((v) => v === one(params.view)) ?? 'upcoming';
  const mine = one(params.mine) === '1';
  const cursor = one(params.cursor);
  const canReview = viewer.can('teacher_applications.review');

  // Server Component: rendered once per request, so one reading of the clock.
  const now = new Date().getTime();
  const page = await listInterviews({
    ...(view === 'upcoming'
      ? { status: 'SCHEDULED', from: new Date(now - 2 * HOUR).toISOString() }
      : { from: new Date(now - 60 * DAY).toISOString(), to: new Date(now).toISOString() }),
    ...(mine ? { interviewerId: viewer.me.id } : {}),
    cursor,
    limit: 50,
  });
  const items = view === 'past' ? [...page.items].reverse() : page.items;
  const stages = canReview
    ? await Promise.all(
        STAGES.map((stage) => listApplications({ status: stage.status, limit: 20 })),
      )
    : [];

  const dayKey = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'full', timeZone });
  const groups = new Map<string, AdminInterview[]>();
  for (const interview of items) {
    const key = dayKey(interview.scheduledAt);
    groups.set(key, [...(groups.get(key) ?? []), interview]);
  }
  const query = (next: { view?: View; mine?: boolean }) => {
    const v = next.view ?? view;
    const m = next.mine ?? mine;
    return { ...(v === 'upcoming' ? {} : { view: v }), ...(m ? { mine: '1' } : {}) };
  };
  const pill = (active: boolean) =>
    cn(
      'inline-flex min-h-11 items-center rounded-full border px-4 text-body-sm whitespace-nowrap transition-colors',
      active ? 'border-green bg-green text-on-green' : 'border-rule text-ink-2 hover:border-ink-3',
    );

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('interviews')} />
      <div className="mb-md flex flex-wrap items-center justify-between gap-sm">
        <nav aria-label={t('viewLabel')}>
          <ul className="flex gap-xs">
            {VIEWS.map((tab) => (
              <li key={tab}>
                <Link
                  href={{ pathname: '/admin/interviews', query: query({ view: tab }) }}
                  aria-current={tab === view ? 'page' : undefined}
                  className={pill(tab === view)}
                >
                  {t(`view.${tab}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href={{ pathname: '/admin/interviews', query: query({ mine: !mine }) }}
          aria-pressed={mine}
          className={pill(mine)}
        >
          {t('mine')}
        </Link>
      </div>

      <div className={cn('grid gap-md', canReview && 'lg:grid-cols-[minmax(0,1fr)_20rem]')}>
        <section aria-labelledby="schedule-title" className="space-y-md">
          <h2 id="schedule-title" className="sr-only">
            {t(`view.${view}`)}
          </h2>
          {items.length === 0 ? (
            <Notice title={view === 'upcoming' ? t('emptyUpcomingTitle') : t('emptyPastTitle')}>
              <p>{mine ? t('emptyMine') : t('emptyBody')}</p>
            </Notice>
          ) : (
            [...groups.entries()].map(([day, interviews]) => (
              <div key={day} className="space-y-xs">
                <h3 className="label-caps text-ink-3">{day}</h3>
                <ul className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-paper-raised">
                  {interviews.map((interview) => {
                    const yours = interview.interviewerId === viewer.me.id;
                    const scheduled = interview.status === 'SCHEDULED';
                    return (
                      <li
                        key={interview.id}
                        className="grid gap-sm px-md py-sm sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:items-center"
                      >
                        <p className="tabular text-body font-medium text-ink-1">
                          {format.dateTime(new Date(interview.scheduledAt), {
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone,
                          })}
                        </p>
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-body-sm font-medium text-ink-1" dir="auto">
                            {canReview ? (
                              <Link
                                href={`/admin/applications/${interview.applicationId}#interviews`}
                                className="underline-offset-4 hover:underline"
                              >
                                {interview.applicantName}
                              </Link>
                            ) : (
                              interview.applicantName
                            )}
                          </p>
                          <p className="text-body-sm text-ink-3">
                            {t('rowMeta', {
                              minutes: interview.durationMinutes,
                              mode: tMode(interview.mode),
                              interviewer: yours
                                ? t('you')
                                : (interview.interviewerName ?? t('unknownInterviewer')),
                            })}
                            {!scheduled && ` · ${tStatus(interview.status)}`}
                          </p>
                          {interview.location && (
                            <p
                              dir="auto"
                              className="flex items-start gap-1 text-body-sm text-ink-2"
                            >
                              <MapPinIcon
                                aria-hidden="true"
                                className="mt-0.5 size-3.5 shrink-0 text-ink-3"
                              />
                              {interview.location}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap justify-end gap-xs">
                          {scheduled && interview.mode === 'IN_PLATFORM' && (
                            <ButtonLink
                              href={`/app/interviews/${interview.id}`}
                              variant={yours ? 'default' : 'outline'}
                              size="sm"
                            >
                              <VideoIcon aria-hidden="true" />
                              {t('openRoom')}
                            </ButtonLink>
                          )}
                          {scheduled &&
                            interview.mode === 'EXTERNAL_LINK' &&
                            interview.meetingUrl && (
                              <Button asChild variant="outline" size="sm">
                                <a
                                  href={interview.meetingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {t('openLink')}
                                </a>
                              </Button>
                            )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
          {page.nextCursor && (
            <div className="flex justify-end">
              <ButtonLink
                href={{
                  pathname: '/admin/interviews',
                  query: { ...query({}), cursor: page.nextCursor },
                }}
                variant="outline"
              >
                {t('next')}
              </ButtonLink>
            </div>
          )}
        </section>

        {canReview && (
          <aside className="space-y-md">
            {STAGES.map((stage, index) => {
              const apps: ApplicationSummary[] = stages[index]?.items ?? [];
              return (
                <section
                  key={stage.status}
                  aria-labelledby={`stage-${stage.key}`}
                  className="space-y-sm rounded-2xl border border-rule bg-paper-raised p-md"
                >
                  <header className="flex items-baseline justify-between gap-sm">
                    <h2 id={`stage-${stage.key}`} className="text-body font-medium text-ink-1">
                      {t(`stage.${stage.key}`)}
                    </h2>
                    <span className="tabular text-body-sm text-ink-3">{apps.length}</span>
                  </header>
                  {apps.length === 0 ? (
                    <p className="flex items-center gap-sm text-body-sm text-ink-3">
                      <span aria-hidden="true" className="size-1.5 rotate-45 bg-gold" />
                      {t('stageEmpty')}
                    </p>
                  ) : (
                    <ul className="space-y-xs">
                      {apps.map((app) => (
                        <li key={app.id}>
                          <Link
                            href={`/admin/applications/${app.id}#interviews`}
                            className="flex min-h-11 items-center gap-sm rounded-xl border border-rule px-sm py-xs text-body-sm transition-colors hover:border-ink-3 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            <span
                              className="min-w-0 flex-1 truncate font-medium text-ink-1"
                              dir="auto"
                            >
                              {app.displayName}
                            </span>
                            <ApplicationStatusBadge status={app.status} />
                            <ChevronRightIcon
                              aria-hidden="true"
                              className="size-4 text-ink-3 rtl:rotate-180"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </aside>
        )}
      </div>
    </>
  );
}

export default function InterviewsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-11 w-64 rounded-full" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      }
    >
      <Desk searchParams={searchParams} />
    </Suspense>
  );
}
