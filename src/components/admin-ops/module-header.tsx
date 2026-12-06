import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import type { Permission } from '@/lib/auth/permissions';
import type { Viewer } from '@/lib/auth/viewer';
import { SectionNav } from './nav';

type NavKey =
  | 'queue'
  | 'invoices'
  | 'ledger'
  | 'payouts'
  | 'refunds'
  | 'bookings'
  | 'requests'
  | 'cancellations'
  | 'packages'
  | 'holidays'
  | 'commission'
  | 'accounts'
  | 'coupons'
  | 'overview'
  | 'finance'
  | 'classes'
  | 'teachers';

export type OpsModule = 'payments' | 'payouts' | 'bookings' | 'catalog' | 'reports';

interface PageDef {
  key: NavKey;
  href: string;
  anyOf: Permission[];
}

/** The pages of each module and the permissions that open them (backend controllers). */
export const MODULE_PAGES: Record<OpsModule, PageDef[]> = {
  payments: [
    { key: 'queue', href: '/admin/payments', anyOf: ['payments.verify'] },
    { key: 'invoices', href: '/admin/payments/invoices', anyOf: ['payments.verify'] },
    { key: 'ledger', href: '/admin/payments/ledger', anyOf: ['ledger.read'] },
  ],
  payouts: [
    { key: 'payouts', href: '/admin/payouts', anyOf: ['payouts.manage'] },
    { key: 'refunds', href: '/admin/payouts/refunds', anyOf: ['refunds.manage'] },
  ],
  bookings: [
    { key: 'bookings', href: '/admin/bookings', anyOf: ['bookings.manage'] },
    { key: 'requests', href: '/admin/bookings/requests', anyOf: ['bookings.manage'] },
    { key: 'cancellations', href: '/admin/bookings/cancellations', anyOf: ['bookings.manage'] },
  ],
  catalog: [
    { key: 'packages', href: '/admin/catalog', anyOf: ['catalog.manage'] },
    { key: 'holidays', href: '/admin/catalog/holidays', anyOf: ['catalog.manage'] },
    {
      key: 'commission',
      href: '/admin/catalog/commission',
      anyOf: ['catalog.manage', 'settings.manage'],
    },
    { key: 'accounts', href: '/admin/catalog/payment-accounts', anyOf: ['catalog.manage'] },
    { key: 'coupons', href: '/admin/catalog/coupons', anyOf: ['coupons.manage'] },
  ],
  reports: [
    { key: 'overview', href: '/admin/reports', anyOf: ['reports.read'] },
    { key: 'finance', href: '/admin/reports/finance', anyOf: ['reports.read'] },
    { key: 'classes', href: '/admin/reports/classes', anyOf: ['reports.read'] },
    { key: 'teachers', href: '/admin/reports/teachers', anyOf: ['reports.read'] },
  ],
};

export function canOpen(viewer: Viewer, module: OpsModule, key: NavKey): boolean {
  const page = MODULE_PAGES[module].find((p) => p.key === key);
  return Boolean(page?.anyOf.some((permission) => viewer.can(permission)));
}

/** The first page of a module the viewer may open, for redirects from a page they may not. */
export function firstOpenPage(viewer: Viewer, module: OpsModule): string | null {
  return (
    MODULE_PAGES[module].find((p) => p.anyOf.some((permission) => viewer.can(permission)))?.href ??
    null
  );
}

/** Module title plus its page tabs, filtered by the viewer's permissions. */
export async function ModuleHeader({
  module,
  current,
  viewer,
  actions,
}: {
  module: OpsModule;
  current: NavKey;
  viewer: Viewer;
  actions?: ReactNode;
}) {
  const tAdmin = await getTranslations('admin');
  const tNav = await getTranslations('adminOps.nav');
  const links = MODULE_PAGES[module]
    .filter((page) => page.anyOf.some((permission) => viewer.can(permission)))
    .map((page) => ({ key: page.key, href: page.href, label: tNav(page.key) }));
  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin(module)} actions={actions} />
      <SectionNav links={links} current={current} />
    </>
  );
}

/** A one-line explanation under the tabs. */
export function Hint({ children }: { children: ReactNode }) {
  return <p className="-mt-sm mb-md max-w-[70ch] text-body-sm text-ink-3">{children}</p>;
}
