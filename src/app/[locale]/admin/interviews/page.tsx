import type { Metadata } from 'next';
import { ChevronRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ApplicationStatusBadge } from '@/components/admin/status-badge';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listApplications } from '@/lib/api/admin';
import type { ApplicationStatus, ApplicationSummary } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('interviews') };
}

const GROUPS: { status: ApplicationStatus; key: 'toSchedule' | 'scheduled' | 'toDecide' }[] = [
  { status: 'UNDER_REVIEW', key: 'toSchedule' },
  { status: 'INTERVIEW_SCHEDULED', key: 'scheduled' },
  { status: 'INTERVIEW_COMPLETED', key: 'toDecide' },
];

/**
 * Interview desk (PRD §6). There is no interview list endpoint yet, so this
 * lists applications by interview stage; scheduling, scoring and cancelling
 * happen on each application.
 */
async function Desk() {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('interviews.manage')) return <Forbidden title={tAdmin('interviews')} />;
  const t = await getTranslations('review.interviews');
  // The stage lists come from the applications endpoint, which needs the review permission.
  if (!viewer.can('teacher_applications.review')) {
    return (
      <>
        <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('interviews')} />
        <Notice title={t('needsReviewTitle')}>
          <p>{t('needsReview')}</p>
        </Notice>
      </>
    );
  }
  const format = await getFormatter();
  const pages = await Promise.all(
    GROUPS.map((group) => listApplications({ status: group.status, limit: 50 })),
  );

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('interviews')} />
      <div className="grid gap-md lg:grid-cols-3">
        {GROUPS.map((group, index) => {
          const items: ApplicationSummary[] = pages[index]?.items ?? [];
          return (
            <section
              key={group.status}
              aria-labelledby={`group-${group.key}`}
              className="flex flex-col gap-sm rounded-2xl border border-rule bg-paper-raised p-md"
            >
              <header className="flex items-baseline justify-between gap-sm">
                <h2 id={`group-${group.key}`} className="text-body font-medium text-ink-1">
                  {t(group.key)}
                </h2>
                <span className="tabular text-body-sm text-ink-3">{items.length}</span>
              </header>
              <p className="text-body-sm text-ink-3">{t(`${group.key}Hint`)}</p>
              {items.length === 0 ? (
                <p className="flex flex-1 items-center gap-sm rounded-xl border border-dashed border-rule-strong p-md text-body-sm text-ink-3">
                  <span aria-hidden="true" className="size-1.5 rotate-45 bg-gold" />
                  {t('empty')}
                </p>
              ) : (
                <ul className="space-y-xs">
                  {items.map((item) => {
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/admin/applications/${item.id}#interviews`}
                          className="flex min-h-11 items-center gap-sm rounded-xl border border-rule px-sm py-xs text-body-sm transition-colors hover:border-ink-3 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-ink-1">
                              {item.displayName}
                            </span>
                            <span className="block text-ink-3">
                              {item.submittedAt
                                ? t('submitted', {
                                    date: format.dateTime(new Date(item.submittedAt), {
                                      dateStyle: 'medium',
                                      timeZone: viewer.me.timezone,
                                    }),
                                  })
                                : ''}
                            </span>
                          </span>
                          <ApplicationStatusBadge status={item.status} />
                          <ChevronRightIcon
                            aria-hidden="true"
                            className="size-4 text-ink-3 rtl:rotate-180"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function InterviewsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-md lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-80 rounded-2xl" />
          ))}
        </div>
      }
    >
      <Desk />
    </Suspense>
  );
}
