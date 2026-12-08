import type { Metadata } from 'next';
import { ArrowRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { DecisionButtons } from '@/components/admin/ustads/decision-buttons';
import { ProposalStatusBadge } from '@/components/admin/ustads/proposal-status';
import { UstadsTabs } from '@/components/admin/ustads/ustads-tabs';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listRateProposals } from '@/lib/api/admin-ustads';
import { PROPOSAL_STATUSES, type ProposalStatus } from '@/lib/api/ustad-lifecycle-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lifecycle.tabs');
  return { title: t('proposals') };
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Rate proposals (PRD §17 UST-02, §40): the Ustad proposes, staff with
 * teachers.approve decide. Approved rates apply to new bookings only.
 */
async function Proposals({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('lifecycle.proposals');
  const tTabs = await getTranslations('lifecycle.tabs');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('teachers.approve')) return <Forbidden title={tTabs('proposals')} />;
  const tStatus = await getTranslations('lifecycle.proposalStatus');
  const format = await getFormatter();
  const params = await searchParams;
  const requested = one(params.status);
  const status: ProposalStatus | 'ALL' =
    requested === 'ALL' ? 'ALL' : (PROPOSAL_STATUSES.find((s) => s === requested) ?? 'PENDING');
  const teacherParam = one(params.teacherId);
  const teacherId = teacherParam && UUID.test(teacherParam) ? teacherParam : undefined;
  const cursor = one(params.cursor);
  const page = await listRateProposals({
    status: status === 'ALL' ? undefined : status,
    teacherId,
    cursor,
    limit: 25,
  });
  const money = (minor: number | null, currency: string) =>
    minor === null
      ? '—'
      : format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });
  const query = (next: ProposalStatus | 'ALL') => ({
    ...(next === 'PENDING' ? {} : { status: next }),
    ...(teacherId ? { teacherId } : {}),
  });

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('ustads')} />
      <UstadsTabs current="proposals" canManage={viewer.can('teachers.manage')} canApprove />
      <p className="mb-md max-w-[65ch] text-body-sm text-ink-3">{t('intro')}</p>
      <nav aria-label={t('filterLabel')} className="-mx-md mb-md overflow-x-auto px-md">
        <ul className="flex gap-xs">
          {([...PROPOSAL_STATUSES, 'ALL'] as const).map((tab) => (
            <li key={tab}>
              <Link
                href={{ pathname: '/admin/ustads/rate-proposals', query: query(tab) }}
                aria-current={tab === status ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border px-4 text-body-sm whitespace-nowrap transition-colors',
                  tab === status
                    ? 'border-green bg-green text-on-green'
                    : 'border-rule text-ink-2 hover:border-ink-3',
                )}
              >
                {tab === 'ALL' ? t('all') : tStatus(tab)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {teacherId && (
        <p className="mb-md text-body-sm text-ink-3">
          {t('filteredByUstad')}{' '}
          <Link
            href={{
              pathname: '/admin/ustads/rate-proposals',
              query: status === 'PENDING' ? {} : { status },
            }}
            className="text-green underline-offset-4 hover:underline"
          >
            {t('clearFilter')}
          </Link>
        </p>
      )}
      {page.items.length === 0 ? (
        <Notice title={status === 'PENDING' ? t('emptyPendingTitle') : t('emptyTitle')}>
          <p>{status === 'PENDING' ? t('emptyPendingBody') : t('emptyBody')}</p>
        </Notice>
      ) : (
        <ul className="space-y-sm">
          {page.items.map((proposal) => (
            <li
              key={proposal.id}
              className="grid gap-md rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start"
            >
              <div className="space-y-sm">
                <div className="flex flex-wrap items-center gap-sm">
                  <Link
                    href={`/admin/ustads/${proposal.teacherId}`}
                    className="text-body font-medium text-ink-1 underline-offset-4 hover:underline"
                    dir="auto"
                  >
                    {proposal.teacher.displayName}
                  </Link>
                  <ProposalStatusBadge status={proposal.status} />
                  <span className="text-body-sm text-ink-3">
                    {t('submittedOn', { date: date(proposal.createdAt) })}
                  </span>
                </div>
                <dl className="grid gap-sm sm:grid-cols-2">
                  {(['hourly', 'monthly'] as const).map((period) => {
                    const now =
                      period === 'hourly'
                        ? proposal.teacher.hourlyRateMinor
                        : proposal.teacher.monthlyRateMinor;
                    const next =
                      period === 'hourly' ? proposal.hourlyRateMinor : proposal.monthlyRateMinor;
                    return (
                      <div key={period} className="rounded-xl border border-rule bg-paper p-sm">
                        <dt className="text-label text-ink-3">{t(period)}</dt>
                        <dd className="mt-0.5 flex flex-wrap items-center gap-xs tabular text-body">
                          <span className="text-ink-3">
                            {money(now, proposal.teacher.currency)}
                          </span>
                          <ArrowRightIcon
                            aria-label={t('changesTo')}
                            className="size-3.5 text-ink-3 rtl:rotate-180"
                          />
                          <span
                            className={cn(
                              'font-semibold',
                              next !== now ? 'text-green-strong' : 'text-ink-1',
                            )}
                          >
                            {money(next, proposal.currency)}
                          </span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                {proposal.note && (
                  <p dir="auto" className="text-body-sm text-ink-2">
                    <span className="text-ink-3">{t('ustadNote')} </span>
                    {proposal.note}
                  </p>
                )}
                {proposal.decidedAt && (
                  <p dir="auto" className="text-body-sm text-ink-2">
                    <span className="text-ink-3">
                      {t('decidedOn', { date: date(proposal.decidedAt) })}{' '}
                    </span>
                    {proposal.decisionNote}
                  </p>
                )}
              </div>
              {proposal.status === 'PENDING' && (
                <DecisionButtons
                  kind="proposal"
                  id={proposal.id}
                  name={proposal.teacher.displayName}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {page.nextCursor && (
        <div className="mt-md flex justify-end">
          <ButtonLink
            href={{
              pathname: '/admin/ustads/rate-proposals',
              query: { ...query(status), cursor: page.nextCursor },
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

export default function RateProposalsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Proposals searchParams={searchParams} />
    </Suspense>
  );
}
