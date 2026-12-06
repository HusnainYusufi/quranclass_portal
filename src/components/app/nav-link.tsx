'use client';

import { Suspense, type ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface NavLinkProps {
  href: string;
  children: ReactNode;
  /** Match only the exact path (for section roots such as /admin). */
  exact?: boolean;
  variant?: 'side' | 'bottom';
}

function StyledLink({
  href,
  children,
  variant = 'side',
  active,
}: NavLinkProps & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-sm rounded-md transition-colors duration-[250ms]',
        variant === 'side' &&
          'min-h-10 px-sm text-body-sm text-ink-2 hover:bg-accent hover:text-ink-1 aria-[current=page]:bg-green-tint aria-[current=page]:font-medium aria-[current=page]:text-green',
        variant === 'bottom' &&
          'min-h-14 flex-1 flex-col justify-center gap-0.5 px-1 text-label text-ink-3 aria-[current=page]:text-green',
        '[&_svg]:size-4 [&_svg]:shrink-0',
        variant === 'bottom' && '[&_svg]:size-5',
      )}
    >
      {children}
    </Link>
  );
}

function ActiveAwareLink(props: NavLinkProps) {
  const pathname = usePathname();
  const active = props.exact
    ? pathname === props.href
    : pathname === props.href || pathname.startsWith(`${props.href}/`);
  return <StyledLink {...props} active={active} />;
}

/**
 * Navigation link that marks the current page with aria-current. The current
 * path is request data on dynamic routes, so it streams in after the shell.
 */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<StyledLink {...props} active={false} />}>
      <ActiveAwareLink {...props} />
    </Suspense>
  );
}
