import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import {
  ApproveAdjustmentDialog,
  CancelAdjustmentButton,
  RejectAdjustmentDialog,
  RequestAdjustmentDialog,
} from '@/components/admin-ops/adjustment-actions';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Pill, type Tone } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { listTeacherDirectory } from '@/lib/api/admin-catalog';
import { listAdjustments, type Adjustment } from '@/lib/api/admin-finance';
import { ADJUSTMENT_STATUSES, type AdjustmentStatus } from '@/lib/api/finance-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.adjustments');
  return { title: t('title') };
}

const TONE: Record<AdjustmentStatus, Tone> = {
  REQUESTED: 'act',
  APPROVED: 'done',
  REJECTED: 'bad',
  CANCELLED: 'off',
};

/**
 * Ledger adjustments with maker-checker (PRD §9, AC-26): one staff member
 * asks, a different one approves, and only then the balanced journal posts.
 */
async function Adjustments({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('finance.adjustments');
  if (!viewer.can('refunds.manage')) return <Forbidden title={t('title')} />;
  const tKind = await getTranslations('finance.adjustmentKind');
  const tStatus = await getTranslations('finance.adjustmentStatus');
  const tAccount = await getTranslations('adminOps.ledgerAccount');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, ADJUSTMENT_STATUSES, 'REQUESTED');
  const cursor = one(params.cursor);
  const [page, directory] = await Promise.all([
    listAdjustments({ status: status === 'all' ? undefined : status, cursor, limit: 25 }),
    listTeacherDirectory({ limit: 20 }).catch(() => null),
  ]);
  const teachers = (directory?.items ?? []).map((item) => ({
    id: item.id,
    displayName: item.displayName,
    status: item.status,
  }));
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const money = (minor: number, currency: string) =>
    format.number(minor / 100, { style: 'currency', currency });
  const target = (a: Adjustment) =>
    a.teacher?.displayName ?? a.payer?.fullName ?? (a.kind === 'CORRECTION' ? t('ledgerOnly') : '');

  return (
    <>
      <ModuleHeader
        module="payouts"
        current="adjustments"
        viewer={viewer}
        actions={<RequestAdjustmentDialog teachers={teachers} />}
      />
      <Hint>{t('hint')}</Hint>
      <StatusTabs
        pathname="/admin/payouts/adjustments"
        statuses={ADJUSTMENT_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
      />
      {page.items.length === 0 ? (
        <Notice title={status === 'REQUESTED' ? t('emptyTitle') : t('emptyOther')}>
          {status === 'REQUESTED' && <p>{t('emptyBody')}</p>}
        </Notice>
      ) : (
        <ul className="space-y-sm">
          {page.items.map((a) => {
            const mine = a.requestedById === viewer.me.id;
            return (
              <li key={a.id} className="rounded-2xl border border-rule bg-paper-raised p-md">
                <div className="flex flex-wrap items-start justify-between gap-sm">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-sm">
                      <span className="text-body font-medium text-ink-1">{tKind(a.kind)}</span>
                      <Pill tone={TONE[a.status]}>{tStatus(a.status)}</Pill>
                    </p>
                    <p className="text-body-sm text-ink-2" dir="auto">
                      {target(a)}
                    </p>
                  </div>
                  <p className="headline text-h3">
                    <Money minor={a.amountMinor} currency={a.currency} />
                  </p>
                </div>
                {a.lines && (
                  <table className="mt-sm w-full max-w-lg text-body-sm">
                    <caption className="sr-only">{t('linesCaption')}</caption>
                    <thead className="text-ink-3">
                      <tr>
                        <th scope="col" className="py-1 text-start font-medium">
                          {t('account')}
                        </th>
                        <th scope="col" className="py-1 text-end font-medium">
                          {t('debit')}
                        </th>
                        <th scope="col" className="py-1 text-end font-medium">
                          {t('credit')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {a.lines.map((line, index) => (
                        <tr key={index}>
                          <td className="py-1">{tAccount(line.account)}</td>
                          <td className="py-1 text-end tabular">
                            {line.amountMinor > 0 && (
                              <Money minor={line.amountMinor} currency={a.currency} />
                            )}
                          </td>
                          <td className="py-1 text-end tabular">
                            {line.amountMinor < 0 && (
                              <Money minor={-line.amountMinor} currency={a.currency} />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="mt-sm text-body-sm text-ink-1" dir="auto">
                  {a.reason}
                </p>
                <p className="mt-xs text-body-sm text-ink-3">
                  {t('requestedBy', {
                    name: a.requestedByName ?? t('someone'),
                    date: when(a.createdAt),
                  })}
                  {a.decidedAt && (
                    <>
                      {' · '}
                      {t('decidedBy', {
                        name: a.decidedByName ?? t('someone'),
                        date: when(a.decidedAt),
                      })}
                    </>
                  )}
                </p>
                {a.decisionNote && (
                  <p className="mt-xs text-body-sm text-ink-2" dir="auto">
                    {a.decisionNote}
                  </p>
                )}
                {a.status === 'REQUESTED' && (
                  <div className="mt-sm flex flex-wrap items-center gap-sm border-t border-rule pt-sm">
                    {mine ? (
                      <>
                        <p className="text-body-sm text-ink-3">{t('waitingForOther')}</p>
                        <CancelAdjustmentButton adjustmentId={a.id} />
                      </>
                    ) : (
                      <>
                        <ApproveAdjustmentDialog
                          adjustmentId={a.id}
                          summary={`${tKind(a.kind)} · ${money(a.amountMinor, a.currency)}`}
                        />
                        <RejectAdjustmentDialog adjustmentId={a.id} />
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pager
        pathname="/admin/payouts/adjustments"
        query={{ status }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function AdjustmentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Adjustments searchParams={searchParams} />
    </Suspense>
  );
}
