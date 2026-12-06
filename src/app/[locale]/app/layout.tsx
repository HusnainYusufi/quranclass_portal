import {
  BookOpenIcon,
  ClipboardListIcon,
  GraduationCapIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { NavLink } from '@/components/app/nav-link';
import { NavSkeleton, Shell } from '@/components/app/shell';
import { AREA_PATH, areasFor, type AppArea } from '@/lib/auth/roles';
import { requireViewer } from '@/lib/auth/viewer';

const AREA_ICON: Record<AppArea, ReactNode> = {
  student: <BookOpenIcon aria-hidden="true" />,
  parent: <UsersIcon aria-hidden="true" />,
  ustad: <GraduationCapIcon aria-hidden="true" />,
  application: <ClipboardListIcon aria-hidden="true" />,
  admin: <ShieldCheckIcon aria-hidden="true" />,
};

async function AreaLinks({ variant }: { variant: 'side' | 'bottom' }) {
  const t = await getTranslations('app');
  const viewer = await requireViewer();
  const areas = areasFor({ roles: viewer.roles, accountType: viewer.me.accountType });
  const label: Record<AppArea, string> = {
    student: t('learning'),
    parent: t('family'),
    ustad: t('teaching'),
    application: t('application'),
    admin: t('admin'),
  };
  const links = [
    ...areas.map((area) => ({ href: AREA_PATH[area], label: label[area], icon: AREA_ICON[area] })),
    { href: '/ustads', label: t('findUstad'), icon: <SearchIcon aria-hidden="true" /> },
  ];
  if (variant === 'bottom') {
    return (
      <ul className="flex">
        {links.map((link) => (
          <li key={link.href} className="flex flex-1">
            <NavLink href={link.href} variant="bottom">
              {link.icon}
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="space-y-1">
      {links.map((link) => (
        <li key={link.href}>
          <NavLink href={link.href}>
            {link.icon}
            {link.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

/** Student, parent, Ustad and applicant homes (PRD §3). */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('common');
  return (
    <Shell
      navLabel={t('account')}
      sideNav={
        <Suspense fallback={<NavSkeleton />}>
          <AreaLinks variant="side" />
        </Suspense>
      }
      mobileNav={
        <Suspense fallback={<div className="h-14" />}>
          <AreaLinks variant="bottom" />
        </Suspense>
      }
    >
      {children}
    </Shell>
  );
}
