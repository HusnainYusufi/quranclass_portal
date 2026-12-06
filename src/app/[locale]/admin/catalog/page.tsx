import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ActiveToggle } from '@/components/admin-ops/active-toggle';
import { Hint, ModuleHeader, firstOpenPage } from '@/components/admin-ops/module-header';
import { Money } from '@/components/admin-ops/money';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { PackageDialog } from '@/components/admin-ops/package-dialog';
import { goTo } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Notice } from '@/components/ui/notice';
import { listAdminPackages } from '@/lib/api/admin-catalog';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('catalog') };
}

/** Packages learners can book (PRD §8): shape, price source and visibility. */
async function Packages() {
  const viewer = await requireArea('admin');
  if (!viewer.can('catalog.manage')) {
    const first = firstOpenPage(viewer, 'catalog');
    if (first && first !== '/admin/catalog') return goTo(first);
    return <Forbidden title={(await getTranslations('admin'))('catalog')} />;
  }
  const t = await getTranslations('adminOps.packages');
  const tType = await getTranslations('adminOps.bookingType');
  const tCommon = await getTranslations('adminOps.common');
  const locale = await getLocale();
  const packages = await listAdminPackages();
  const sorted = [...packages].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
  const label = (name: string, nameUr: string | null) =>
    locale === 'ur' && nameUr ? nameUr : name;

  return (
    <>
      <ModuleHeader
        module="catalog"
        current="packages"
        viewer={viewer}
        actions={<PackageDialog />}
      />
      <Hint>{t('hint')}</Hint>
      {sorted.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <OpsTable
          caption={t('caption')}
          rows={sorted}
          rowKey={(p) => p.id}
          columns={[
            {
              key: 'name',
              header: t('name'),
              cell: (p) => (
                <span className="block">
                  <span dir="auto">{label(p.name, p.nameUr)}</span>
                  <span className="font-mono block text-body-sm font-normal text-ink-3" dir="ltr">
                    {p.key}
                  </span>
                </span>
              ),
            },
            { key: 'type', header: t('type'), cell: (p) => tType(p.type) },
            {
              key: 'shape',
              header: t('shape'),
              hideBelow: 'sm',
              cell: (p) =>
                p.type === 'MONTHLY'
                  ? t('shapeMonthly', { perWeek: p.sessionsPerWeek, minutes: p.durationMinutes })
                  : t('shapeCount', { count: p.sessionCount, minutes: p.durationMinutes }),
            },
            {
              key: 'price',
              header: t('price'),
              numeric: true,
              cell: (p) =>
                p.fixedPriceMinor === null ? (
                  <span className="text-ink-3">{t('fromRate')}</span>
                ) : (
                  <Money minor={p.fixedPriceMinor} />
                ),
            },
            {
              key: 'order',
              header: t('order'),
              numeric: true,
              hideBelow: 'lg',
              cell: (p) => p.sortOrder,
            },
            {
              key: 'active',
              header: tCommon('status'),
              interactive: true,
              cell: (p) => (
                <ActiveToggle kind="package" id={p.id} active={p.active} name={p.name} />
              ),
            },
            {
              key: 'edit',
              header: tCommon('edit'),
              interactive: true,
              cell: (p) => <PackageDialog pkg={p} />,
            },
          ]}
        />
      )}
    </>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Packages />
    </Suspense>
  );
}
