import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TeacherStatusBadge } from '@/components/admin/status-badge';
import { TeacherActions } from '@/components/admin/teacher-actions';
import { UstadsTabs } from '@/components/admin/ustads/ustads-tabs';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listAdminTeachers } from '@/lib/api/admin';
import { TEACHER_STATUSES, type TeacherStatus } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('ustads') };
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Approved Ustads and their lifecycle (PRD §17). Approval itself happens on the application. */
async function Ustads({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  const t = await getTranslations('review.ustads');
  if (!viewer.can('teachers.manage')) {
    if (!viewer.can('teachers.approve')) return <Forbidden title={tAdmin('ustads')} />;
    const tTabs = await getTranslations('lifecycle.tabs');
    return (
      <>
        <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('ustads')} />
        <Notice
          title={t('approveOnlyTitle')}
          actions={
            <>
              <ButtonLink href="/admin/ustads/rate-proposals">{tTabs('proposals')}</ButtonLink>
              <ButtonLink href="/admin/ustads/changes" variant="outline">
                {tTabs('changes')}
              </ButtonLink>
            </>
          }
        >
          <p>{tTabs('approveOnlyBody')}</p>
        </Notice>
      </>
    );
  }
  const tStatus = await getTranslations('enums.teacherStatus');
  const tRank = await getTranslations('enums.rankInternal');
  const format = await getFormatter();
  const params = await searchParams;
  const requested = one(params.status);
  const status: TeacherStatus | undefined = TEACHER_STATUSES.find((s) => s === requested);
  const cursor = one(params.cursor);
  const page = await listAdminTeachers({ status, cursor, limit: 25 });
  const money = (minor: number | null, currency: string) =>
    minor === null
      ? '—'
      : format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
  const tabValue = status ?? 'all';

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('ustads')} />
      <UstadsTabs current="ustads" canManage canApprove={viewer.can('teachers.approve')} />
      <nav aria-label={t('filterLabel')} className="-mx-md mb-md overflow-x-auto px-md">
        <ul className="flex gap-xs">
          {(['all', ...TEACHER_STATUSES] as const).map((tab) => (
            <li key={tab}>
              <Link
                href={{ pathname: '/admin/ustads', query: tab === 'all' ? {} : { status: tab } }}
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
        <div className="overflow-x-auto rounded-2xl border border-rule bg-paper-raised">
          <table className="w-full min-w-[44rem] text-body-sm">
            <caption className="sr-only">{t('caption')}</caption>
            <thead className="border-b border-rule bg-paper-sunken/50 text-ink-3">
              <tr>
                <th scope="col" className="px-md py-sm text-start font-medium">
                  {t('name')}
                </th>
                <th scope="col" className="px-md py-sm text-start font-medium">
                  {t('rank')}
                </th>
                <th scope="col" className="px-md py-sm text-start font-medium">
                  {t('rates')}
                </th>
                <th scope="col" className="px-md py-sm text-start font-medium">
                  {t('status')}
                </th>
                <th scope="col" className="px-md py-sm text-end font-medium">
                  {t('actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {page.items.map((teacher) => (
                <tr key={teacher.id} className="align-top">
                  <td className="px-md py-sm">
                    <Link
                      href={`/admin/ustads/${teacher.id}`}
                      className="font-medium text-ink-1 underline-offset-4 hover:underline"
                      dir="auto"
                    >
                      {teacher.displayName}
                    </Link>
                    <p className="text-ink-3">
                      {teacher.approvedAt
                        ? t('approvedOn', {
                            date: format.dateTime(new Date(teacher.approvedAt), {
                              dateStyle: 'medium',
                              timeZone: viewer.me.timezone,
                            }),
                          })
                        : '—'}
                      {!teacher.acceptingBookings &&
                        teacher.status === 'ACTIVE' &&
                        ` · ${t('paused')}`}
                    </p>
                  </td>
                  <td className="px-md py-sm text-ink-2">
                    {teacher.rank ? tRank(teacher.rank) : '—'}
                  </td>
                  <td className="px-md py-sm tabular text-ink-2">
                    <p>
                      {t('perHour', { amount: money(teacher.hourlyRateMinor, teacher.currency) })}
                    </p>
                    <p className="text-ink-3">
                      {t('perMonth', { amount: money(teacher.monthlyRateMinor, teacher.currency) })}
                    </p>
                  </td>
                  <td className="px-md py-sm">
                    <TeacherStatusBadge status={teacher.status} />
                    {teacher.statusReason && (
                      <p dir="auto" className="mt-1 max-w-[24ch] text-ink-3">
                        {teacher.statusReason}
                      </p>
                    )}
                  </td>
                  <td className="px-md py-sm">
                    <TeacherActions
                      teacherId={teacher.id}
                      name={teacher.displayName}
                      status={teacher.status}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page.nextCursor && (
        <div className="mt-md flex justify-end">
          <ButtonLink
            href={{
              pathname: '/admin/ustads',
              query: { ...(status ? { status } : {}), cursor: page.nextCursor },
            }}
            variant="outline"
          >
            {t('next')}
          </ButtonLink>
        </div>
      )}
    </>
  );
}

export default function UstadsAdminPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Ustads searchParams={searchParams} />
    </Suspense>
  );
}
