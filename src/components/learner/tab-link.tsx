'use client';

import { Suspense, type ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface TabLinkProps {
  href: string;
  children: ReactNode;
  exact?: boolean;
}

function Styled({ href, children, active }: TabLinkProps & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative inline-flex min-h-11 items-center gap-1.5 rounded-sm px-sm text-body-sm whitespace-nowrap text-ink-3 transition-colors duration-[250ms] hover:text-ink-1',
        'after:absolute after:inset-x-sm after:-bottom-px after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:bg-green after:transition-transform after:duration-[400ms] after:ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:after:transition-none',
        'aria-[current=page]:font-medium aria-[current=page]:text-ink-1 aria-[current=page]:after:scale-x-100',
        '[&_svg]:size-4 [&_svg]:shrink-0',
      )}
    >
      {children}
    </Link>
  );
}

function Aware(props: TabLinkProps) {
  const pathname = usePathname();
  const active = props.exact
    ? pathname === props.href
    : pathname === props.href || pathname.startsWith(`${props.href}/`);
  return <Styled {...props} active={active} />;
}

/** A tab in the learner rail; the current page is marked with aria-current. */
export function TabLink(props: TabLinkProps) {
  return (
    <Suspense fallback={<Styled {...props} active={false} />}>
      <Aware {...props} />
    </Suspense>
  );
}
