import type { Metadata } from 'next';
import { ChevronRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ProposalStatusBadge } from '@/components/admin/ustads/proposal-status';
import { UstadsTabs } from '@/components/admin/ustads/ustads-tabs';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listChangeRequests } from '@/lib/api/admin-ustads';
import {
  CHANGE_KINDS,
  PROPOSAL_STATUSES,
  type ChangeKind,
  type ProposalStatus,
} from '@/lib/api/ustad-lifecycle-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lifecycle.tabs');
  return { title: t('changes') };
}

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Profile changes an approved Ustad asked for (PRD §6, §17): certificates,
 * qualifications, photo, introduction video, display name and identity
 * documents. Nothing changes on the profile until staff approve.
 */
async function Changes({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('lifecycle.changes');
  const tTabs = await getTranslations('lifecycle.tabs');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('teachers.approve')) return <Forbidden title={tTabs('changes')} />;
  const tStatus = await getTranslations('lifecycle.proposalStatus');
  const tKind = await getTranslations('lifecycle.changeKind');
  const format = await getFormatter();
  const params = await searchParams;
  const requested = one(params.status);
  const status: ProposalStatus | 'ALL' =
    requested === 'ALL' ? 'ALL' : (PROPOSAL_STATUSES.find((s) => s === requested) ?? 'PENDING');
  const kindParam = one(params.kind);
  const kind: ChangeKind | undefined = CHANGE_KINDS.find((k) => k === kindParam);
  const teacherParam = one(params.teacherId);
  const teacherId = teacherParam && UUID.test(teacherParam) ? teacherParam : undefined;
  const cursor = one(params.cursor);
  const page = await listChangeRequests({
    status: status === 'ALL' ? undefined : status,
    kind,
    teacherId,
    cursor,
    limit: 25,
  });
  const query = (next: { status?: ProposalStatus | 'ALL'; kind?: ChangeKind | null }) => {
    const s = next.status ?? status;
    const k = next.kind === null ? undefined : (next.kind ?? kind);
    return {
      ...(s === 'PENDING' ? {} : { status: s }),
      ...(k ? { kind: k } : {}),
      ...(teacherId ? { teacherId } : {}),
    };
  };
  const pill = (active: boolean) =>
    cn(
      'inline-flex min-h-11 items-center rounded-full border px-4 text-body-sm whitespace-nowrap transition-colors',
      active ? 'border-green bg-green text-on-green' : 'border-rule text-ink-2 hover:border-ink-3',
    );

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('ustads')} />
      <UstadsTabs current="changes" canManage={viewer.can('teachers.manage')} canApprove />
      <p className="mb-md max-w-[65ch] text-body-sm text-ink-3">{t('intro')}</p>
      <nav aria-label={t('filterLabel')} className="-mx-md mb-sm overflow-x-auto px-md">
        <ul className="flex gap-xs">
          {([...PROPOSAL_STATUSES, 'ALL'] as const).map((tab) => (
            <li key={tab}>
              <Link
                href={{ pathname: '/admin/ustads/changes', query: query({ status: tab }) }}
                aria-current={tab === status ? 'page' : undefined}
                className={pill(tab === status)}
              >
                {tab === 'ALL' ? t('all') : tStatus(tab)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label={t('kindLabel')} className="-mx-md mb-md overflow-x-auto px-md">
        <ul className="flex gap-xs">
          {([null, ...CHANGE_KINDS] as const).map((tab) => (
            <li key={tab ?? 'any'}>
              <Link
                href={{ pathname: '/admin/ustads/changes', query: query({ kind: tab }) }}
                aria-current={tab === (kind ?? null) ? 'page' : undefined}
                className={pill(tab === (kind ?? null))}
              >
                {tab === null ? t('anyKind') : tKind(tab)}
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
              pathname: '/admin/ustads/changes',
              query: { ...(status === 'PENDING' ? {} : { status }), ...(kind ? { kind } : {}) },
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
        <ul className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-paper-raised">
          {page.items.map((request) => (
            <li key={request.id}>
              <Link
                href={`/admin/ustads/changes/${request.id}`}
                className="flex min-h-14 items-center gap-md px-md py-sm transition-colors hover:bg-paper-sunken/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-sm font-medium text-ink-1" dir="auto">
                    {request.teacher.displayName}
                  </span>
                  <span className="block text-body-sm text-ink-3">
                    {t('rowMeta', {
                      kind: tKind(request.kind),
                      date: format.dateTime(new Date(request.createdAt), {
                        dateStyle: 'medium',
                        timeZone: viewer.me.timezone,
                      }),
                    })}
                  </span>
                </span>
                <ProposalStatusBadge status={request.status} />
                <ChevronRightIcon aria-hidden="true" className="size-4 text-ink-3 rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {page.nextCursor && (
        <div className="mt-md flex justify-end">
          <ButtonLink
            href={{
              pathname: '/admin/ustads/changes',
              query: { ...query({}), cursor: page.nextCursor },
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

export default function ChangeRequestsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Changes searchParams={searchParams} />
    </Suspense>
  );
}
