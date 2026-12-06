import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ActiveToggle } from '@/components/admin-ops/active-toggle';
import { CouponDialog } from '@/components/admin-ops/coupon-dialog';
import { Hint, ModuleHeader } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { Pager } from '@/components/admin-ops/nav';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { one, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Notice } from '@/components/ui/notice';
import { listCoupons } from '@/lib/api/admin-catalog';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('coupons') };
}

/** Discount codes (PRD §9): limits, dates and on/off. */
async function Coupons({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('coupons.manage')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('coupons')} />;
  }
  const t = await getTranslations('adminOps.coupons');
  const tType = await getTranslations('adminOps.bookingType');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const params = await searchParams;
  const cursor = one(params.cursor);
  const page = await listCoupons({ cursor, limit: 25 });
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  return (
    <>
      <ModuleHeader module="catalog" current="coupons" viewer={viewer} actions={<CouponDialog />} />
      <Hint>{t('hint')}</Hint>
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={page.items}
          rowKey={(c) => c.id}
          columns={[
            {
              key: 'code',
              header: t('code'),
              cell: (c) => (
                <span className="block">
                  <span className="font-mono tracking-wide" dir="ltr">
                    {c.code}
                  </span>
                  {c.description && (
                    <span className="block text-body-sm font-normal text-ink-3" dir="auto">
                      {c.description}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'discount',
              header: t('discount'),
              numeric: true,
              cell: (c) =>
                c.kind === 'PERCENT' ? (
                  <span dir="ltr" className="font-medium text-ink-1">
                    {format.number((c.percentBasisPoints ?? 0) / 10_000, {
                      style: 'percent',
                      maximumFractionDigits: 2,
                    })}
                  </span>
                ) : (
                  <Money
                    minor={c.amountMinor ?? 0}
                    currency={c.currency}
                    className="font-medium text-ink-1"
                  />
                ),
            },
            {
              key: 'applies',
              header: t('appliesTo'),
              hideBelow: 'lg',
              cell: (c) =>
                c.bookingTypes.length === 0
                  ? t('allTypes')
                  : c.bookingTypes.map((x) => tType(x)).join(', '),
            },
            {
              key: 'usage',
              header: t('usage'),
              hideBelow: 'sm',
              cell: (c) => (
                <span className="block tabular">
                  {c.maxRedemptions === null
                    ? t('usageNoLimit', { used: c.redeemedCount })
                    : t('usageOf', { used: c.redeemedCount, max: c.maxRedemptions })}
                  <span className="block text-body-sm text-ink-3">
                    {t('perUser', { count: c.perUserLimit })}
                  </span>
                </span>
              ),
            },
            {
              key: 'validity',
              header: t('validity'),
              hideBelow: 'md',
              cell: (c) => (
                <span className="tabular">
                  {c.validFrom && c.validUntil
                    ? t('fromUntil', { from: date(c.validFrom), until: date(c.validUntil) })
                    : c.validFrom
                      ? t('fromOnly', { from: date(c.validFrom) })
                      : c.validUntil
                        ? t('untilOnly', { until: date(c.validUntil) })
                        : t('always')}
                </span>
              ),
            },
            {
              key: 'active',
              header: tCommon('status'),
              interactive: true,
              cell: (c) => <ActiveToggle kind="coupon" id={c.id} active={c.active} name={c.code} />,
            },
            {
              key: 'edit',
              header: tCommon('edit'),
              interactive: true,
              cell: (c) => <CouponDialog coupon={c} />,
            },
          ]}
        />
      )}
      <Pager
        pathname="/admin/catalog/coupons"
        query={{}}
        cursor={cursor}
        nextCursor={page.nextCursor}
      />
    </>
  );
}

export default function CouponsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Coupons searchParams={searchParams} />
    </Suspense>
  );
}
