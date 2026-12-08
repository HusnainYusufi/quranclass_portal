import type { Metadata } from 'next';
import { SearchBox } from '@/components/admin/search-box';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Hint, ModuleHeader, firstOpenPage } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { ApproveBatchDialog } from '@/components/admin-ops/payout-batch';
import { goTo, one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { PayoutStatusPill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { listAdminPayouts, PAYOUT_STATUSES } from '@/lib/api/admin-finance';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('payouts') };
}

/** Ustad withdrawal requests (PRD §10): approve, send, then record the transfer. */
async function Payouts({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('payouts.manage')) {
    const first = firstOpenPage(viewer, 'payouts');
    if (first) return goTo(first);
    return <Forbidden title={(await getTranslations('admin'))('payouts')} />;
  }
  const t = await getTranslations('adminOps.payouts');
  const tFinance = await getTranslations('finance.payouts');
  const tStatus = await getTranslations('adminOps.status.payout');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, PAYOUT_STATUSES, 'REQUESTED');
  const cursor = one(params.cursor);
  const rawCycle = one(params.cycle);
  const cycle = rawCycle && /^\d{4}-(W\d{2}|\d{2})$/.test(rawCycle) ? rawCycle : undefined;
  const { raw, q } = searchTerm(params.q);
  const tSearch = await getTranslations('adminPlatform.search');
  const page = await listAdminPayouts({
    status: status === 'all' ? undefined : status,
    ...(cycle ? { cycleKey: cycle } : {}),
    q,
    cursor,
    limit: 25,
  });
  // Requested withdrawals grouped by settlement cycle: each group is one payout batch.
  const batches =
    status === 'REQUESTED'
      ? [...new Set(page.items.map((p) => p.cycleKey).filter((key): key is string => !!key))]
      : [];
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });

  return (
    <>
      <ModuleHeader module="payouts" current="payouts" viewer={viewer} />
      <Hint>{t('hint')}</Hint>
      <SearchBox
        id="payouts-q"
        value={raw}
        placeholder={tSearch('payouts')}
        keep={{ status, cycle }}
        pathname="/admin/payouts"
      />
      <StatusTabs
        pathname="/admin/payouts"
        statuses={PAYOUT_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
        query={{ ...(cycle ? { cycle } : {}), q }}
      />
      {(batches.length > 0 || cycle) && (
        <div className="mb-md flex flex-wrap items-center gap-sm rounded-2xl border border-rule bg-paper-raised p-md">
          <p className="text-body-sm text-ink-2">
            {cycle ? tFinance('cycleFilter', { cycle }) : tFinance('batchHint')}
          </p>
          {batches.map((key) => (
            <ApproveBatchDialog
              key={key}
              cycleKey={key}
              count={page.items.filter((p) => p.cycleKey === key).length}
            />
          ))}
        </div>
      )}
      {page.items.length === 0 ? (
        <Notice title={status === 'REQUESTED' ? t('emptyTitle') : t('emptyOther')}>
          {status === 'REQUESTED' && <p>{t('emptyBody')}</p>}
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          openLabel={tCommon('open')}
          rows={page.items}
          rowKey={(p) => p.id}
          rowHref={(p) => `/admin/payouts/${p.id}`}
          columns={[
            {
              key: 'teacher',
              header: t('teacher'),
              cell: (p) => <span dir="auto">{p.teacher?.displayName ?? t('unknownTeacher')}</span>,
            },
            {
              key: 'amount',
              header: tCommon('amount'),
              numeric: true,
              cell: (p) => (
                <Money minor={p.amountMinor} currency={p.currency} className="text-ink-1" />
              ),
            },
            {
              key: 'earnings',
              header: t('earnings'),
              numeric: true,
              hideBelow: 'sm',
              cell: (p) => p.earningsCount,
            },
            {
              key: 'account',
              header: t('account'),
              hideBelow: 'lg',
              cell: (p) =>
                p.payoutAccount ? (
                  <span>
                    {p.payoutAccount.accountTitle}{' '}
                    <span className="text-ink-3" dir="ltr">
                      ••{p.payoutAccount.accountLast4}
                    </span>
                  </span>
                ) : (
                  <span className="text-danger">—</span>
                ),
            },
            {
              key: 'cycle',
              header: tFinance('cycle'),
              hideBelow: 'lg',
              cell: (p) => <span className="tabular">{p.cycleKey ?? '—'}</span>,
            },
            {
              key: 'requested',
              header: t('requested'),
              hideBelow: 'md',
              cell: (p) => <span className="tabular">{when(p.createdAt)}</span>,
            },
            {
              key: 'status',
              header: tCommon('status'),
              cell: (p) => <PayoutStatusPill status={p.status} />,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/payouts"
        query={{ status, ...(cycle ? { cycle } : {}), q }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function PayoutsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Payouts searchParams={searchParams} />
    </Suspense>
  );
}
