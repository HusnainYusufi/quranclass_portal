import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { AdminIcon } from '@/components/app/admin-icon';
import { AdminMobileNav } from '@/components/app/admin-mobile-nav';
import { NavLink } from '@/components/app/nav-link';
import { NavSkeleton, Shell } from '@/components/app/shell';
import { LayoutDashboardIcon } from 'lucide-react';
import { AreaIntl } from '@/i18n/area-intl';
import { sectionsFor } from '@/lib/auth/permissions';
import { requireArea } from '@/lib/auth/viewer';

async function loadSections() {
  const viewer = await requireArea('admin');
  return sectionsFor({ roles: viewer.roles, permissions: viewer.me.permissions });
}

/** Sidebar entries are filtered by the viewer's permissions (PRD §18, §26). */
async function AdminSideNav() {
  const t = await getTranslations('admin');
  const sections = await loadSections();
  return (
    <div className="space-y-md">
      <NavLink href="/admin" exact>
        <LayoutDashboardIcon aria-hidden="true" />
        {t('dashboard')}
      </NavLink>
      {sections.length > 0 && (
        <div>
          <p className="mb-1 px-sm label-caps text-ink-3">{t('modules')}</p>
          <ul className="space-y-0.5">
            {sections.map((section) => (
              <li key={section.slug}>
                <NavLink href={`/admin/${section.slug}`}>
                  <AdminIcon name={section.icon} />
                  {t(section.slug)}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

async function AdminBottomNav() {
  const t = await getTranslations('admin');
  const sections = await loadSections();
  return (
    <AdminMobileNav
      label={t('navLabel')}
      dashboard={t('dashboard')}
      links={sections.map((s) => ({ href: `/admin/${s.slug}`, label: t(s.slug) }))}
    />
  );
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('admin');
  return (
    <AreaIntl area="admin">
      <Shell
        navLabel={t('navLabel')}
        sideNav={
          <Suspense fallback={<NavSkeleton />}>
            <AdminSideNav />
          </Suspense>
        }
        mobileNav={
          <Suspense fallback={<div className="h-14" />}>
            <AdminBottomNav />
          </Suspense>
        }
      >
        {children}
      </Shell>
    </AreaIntl>
  );
}
