import type { Metadata } from 'next';
import { ChevronRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { ApplicationStatusBadge } from '@/components/admin/status-badge';
import { Forbidden } from '@/components/admin/forbidden';
import { SearchBox } from '@/components/admin/search-box';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { listApplications } from '@/lib/api/admin';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Queue tabs; drafts stay private to the applicant, so they are not listed. */
const TABS = APPLICATION_STATUSES.filter((status) => status !== 'DRAFT');

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('applications') };
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Teacher applications queue (PRD §6, §18), filtered by status. */
async function Queue({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('teacher_applications.review'))
    return <Forbidden title={tAdmin('applications')} />;
  const t = await getTranslations('review.queue');
  const tStatus = await getTranslations('enums.applicationStatus');
  const tSpecialization = await getTranslations('enums.specialization');
  const format = await getFormatter();
  const params = await searchParams;
  const requested = one(params.status);
  const status: ApplicationStatus | undefined =
    requested === 'all' ? undefined : (TABS.find((tab) => tab === requested) ?? 'SUBMITTED');
  const cursor = one(params.cursor);
  const { raw, q } = searchTerm(params.q);
  const tSearch = await getTranslations('adminPlatform.search');
  const page = await listApplications({ status, q, cursor, limit: 25 });
  const tabValue = status ?? 'all';

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('applications')} />
      <SearchBox
        id="applications-q"
        value={raw}
        placeholder={tSearch('applications')}
        keep={{ status: tabValue }}
        pathname="/admin/applications"
      />
      <nav aria-label={t('filterLabel')} className="-mx-md mb-md overflow-x-auto px-md">
        <ul className="flex gap-xs">
          {[...TABS, 'all' as const].map((tab) => (
            <li key={tab}>
              <Link
                href={{
                  pathname: '/admin/applications',
                  query: q ? { status: tab, q } : { status: tab },
                }}
                aria-current={tab === tabValue ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-4 text-body-sm whitespace-nowrap transition-colors',
                  tab === tabValue
                    ? 'border-green bg-green text-on-green'
                    : 'border-rule text-ink-2 hover:border-ink-3',
                )}
              >
                {tab === 'all' ? t('all') : tStatus(tab)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-rule bg-paper-raised">
          <table className="w-full text-body-sm">
            <caption className="sr-only">{t('caption')}</caption>
            <thead className="border-b border-rule bg-paper-sunken/50 text-start text-ink-3">
              <tr>
                <th scope="col" className="px-md py-sm text-start font-medium">
                  {t('applicant')}
                </th>
                <th scope="col" className="hidden px-md py-sm text-start font-medium md:table-cell">
                  {t('teaches')}
                </th>
                <th scope="col" className="hidden px-md py-sm text-start font-medium sm:table-cell">
                  {t('submitted')}
                </th>
                <th scope="col" className="px-md py-sm text-start font-medium">
                  {t('status')}
                </th>
                <th scope="col" className="w-10 px-md py-sm">
                  <span className="sr-only">{t('open')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {page.items.map((item) => (
                <tr
                  key={item.id}
                  className="group relative transition-colors hover:bg-paper-sunken/40"
                >
                  <td className="px-md py-sm">
                    <Link
                      href={`/admin/applications/${item.id}`}
                      className="font-medium text-ink-1 after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:ring-[3px] after:focus-visible:ring-ring/50"
                    >
                      {item.displayName}
                    </Link>
                    {item.reviewerId === viewer.me.id && (
                      <span className="ms-sm text-gold-ink">{t('mine')}</span>
                    )}
                  </td>
                  <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                    {item.specializations.map((s) => tSpecialization(s)).join(', ') || '—'}
                  </td>
                  <td className="hidden px-md py-sm tabular text-ink-2 sm:table-cell">
                    {item.submittedAt
                      ? format.dateTime(new Date(item.submittedAt), {
                          dateStyle: 'medium',
                          timeZone: viewer.me.timezone,
                        })
                      : '—'}
                  </td>
                  <td className="px-md py-sm">
                    <ApplicationStatusBadge status={item.status} />
                  </td>
                  <td className="px-md py-sm text-ink-3">
                    <ChevronRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-md flex justify-between gap-sm">
        {cursor ? (
          <ButtonLink
            href={{
              pathname: '/admin/applications',
              query: q ? { status: tabValue, q } : { status: tabValue },
            }}
            variant="ghost"
          >
            {t('first')}
          </ButtonLink>
        ) : (
          <span />
        )}
        {page.nextCursor && (
          <ButtonLink
            href={{
              pathname: '/admin/applications',
              query: q
                ? { status: tabValue, q, cursor: page.nextCursor }
                : { status: tabValue, cursor: page.nextCursor },
            }}
            variant="outline"
          >
            {t('next')}
          </ButtonLink>
        )}
      </div>
    </>
  );
}

export default function ApplicationsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}
