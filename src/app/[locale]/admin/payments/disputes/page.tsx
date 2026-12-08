import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ResolveDisputeDialog } from '@/components/admin-ops/dispute-actions';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager, StatusTabs } from '@/components/admin-ops/nav';
import { one, statusParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { InvoiceStatusPill, Pill } from '@/components/admin-ops/status';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listDisputes } from '@/lib/api/admin-finance';
import { DISPUTE_STATUSES } from '@/lib/api/finance-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.disputes');
  return { title: t('title') };
}

/**
 * Payment disputes (PRD §9): while one is open the invoice is DISPUTED and the
 * booking's Ustad earnings that were not paid out are on hold.
 */
async function Disputes({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('finance.disputes');
  if (!viewer.can('refunds.manage')) return <Forbidden title={t('title')} />;
  const tStatus = await getTranslations('finance.disputeStatus');
  const tResolution = await getTranslations('finance.disputeResolution');
  const format = await getFormatter();
  const params = await searchParams;
  const status = statusParam(params.status, DISPUTE_STATUSES, 'OPEN');
  const cursor = one(params.cursor);
  const page = await listDisputes({
    status: status === 'all' ? undefined : status,
    cursor,
    limit: 25,
  });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });

  return (
    <>
      <ModuleHeader module="payments" current="disputes" viewer={viewer} />
      <Hint>{t('hint')}</Hint>
      <StatusTabs
        pathname="/admin/payments/disputes"
        statuses={DISPUTE_STATUSES}
        current={status}
        label={(s) => tStatus(s)}
      />
      {page.items.length === 0 ? (
        <Notice title={status === 'OPEN' ? t('emptyTitle') : t('emptyOther')}>
          {status === 'OPEN' && <p>{t('emptyBody')}</p>}
        </Notice>
      ) : (
        <ul className="space-y-sm">
          {page.items.map((d) => (
            <li key={d.id} className="rounded-2xl border border-rule bg-paper-raised p-md">
              <div className="flex flex-wrap items-start justify-between gap-sm">
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-sm">
                    <Link
                      href={`/admin/payments/invoices/${d.invoiceId}`}
                      className="font-medium text-green underline-offset-4 hover:underline"
                      dir="ltr"
                    >
                      {d.invoiceNumber}
                    </Link>
                    <Pill tone={d.status === 'OPEN' ? 'bad' : 'off'}>{tStatus(d.status)}</Pill>
                  </p>
                  <p className="text-body-sm text-ink-2" dir="auto">
                    {d.payerName ?? t('unknownPayer')}
                  </p>
                </div>
                <p className="headline text-h3">
                  <Money minor={d.amountMinor} currency={d.currency} />
                </p>
              </div>
              <p className="mt-sm text-body-sm text-ink-1" dir="auto">
                {d.reason}
              </p>
              <p className="mt-xs flex flex-wrap items-center gap-xs text-body-sm text-ink-3">
                <span>{t('opened', { date: when(d.createdAt) })}</span>
                <span aria-hidden="true">·</span>
                <span>{t('wasStatus')}</span>
                <InvoiceStatusPill status={d.previousStatus} />
                {d.status === 'OPEN' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{t('held', { count: d.heldEarnings })}</span>
                  </>
                )}
              </p>
              {d.status === 'RESOLVED' && d.resolution && (
                <p className="mt-xs text-body-sm text-ink-2" dir="auto">
                  {t('resolvedLine', {
                    resolution: tResolution(d.resolution),
                    date: d.resolvedAt ? when(d.resolvedAt) : '',
                  })}{' '}
                  {d.resolutionNote}
                </p>
              )}
              {d.status === 'OPEN' && (
                <div className="mt-sm border-t border-rule pt-sm">
                  <ResolveDisputeDialog
                    disputeId={d.id}
                    maxMinor={d.amountMinor}
                    currency={d.currency}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pager
        pathname="/admin/payments/disputes"
        query={{ status }}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function DisputesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Disputes searchParams={searchParams} />
    </Suspense>
  );
}
