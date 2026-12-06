'use client';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

const ITEMS = [
  { key: 'overview', href: '/app/ustad', exact: true },
  { key: 'schedule', href: '/app/ustad/schedule', also: '/app/ustad/classes' },
  { key: 'requests', href: '/app/ustad/requests' },
  { key: 'availability', href: '/app/ustad/availability' },
  { key: 'students', href: '/app/ustad/students' },
  { key: 'earnings', href: '/app/ustad/earnings' },
  { key: 'profile', href: '/app/ustad/profile' },
] as const;

type Item = (typeof ITEMS)[number];

function isActive(item: Item, pathname: string | null): boolean {
  if (!pathname) return false;
  const under = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  if ('exact' in item) return pathname === item.href;
  return under(item.href) || ('also' in item && under(item.also));
}

function Links({ pathname }: { pathname: string | null }) {
  const t = useTranslations('teaching.nav');
  return (
    <ul className="flex min-w-max gap-1">
      {ITEMS.map((item) => {
        const active = isActive(item, pathname);
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative inline-flex min-h-11 items-center px-sm text-body-sm text-ink-2 transition-colors duration-[250ms] hover:text-ink-1',
                'after:absolute after:inset-x-sm after:bottom-0 after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:bg-green after:transition-transform after:duration-[250ms] motion-reduce:after:transition-none',
                'aria-[current=page]:font-medium aria-[current=page]:text-green aria-[current=page]:after:scale-x-100',
              )}
            >
              {t(item.key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveLinks() {
  return <Links pathname={usePathname()} />;
}

/**
 * The Ustad workspace's sections. A scrolling strip on small screens, so every
 * section stays one tap away without a second menu.
 */
export function UstadNav() {
  const t = useTranslations('teaching.nav');
  return (
    <nav
      aria-label={t('label')}
      className="-mx-md mb-lg [scrollbar-width:none] overflow-x-auto border-b border-rule px-md sm:-mx-lg sm:px-lg lg:mx-0 lg:px-0"
    >
      <Suspense fallback={<Links pathname={null} />}>
        <ActiveLinks />
      </Suspense>
    </nav>
  );
}
