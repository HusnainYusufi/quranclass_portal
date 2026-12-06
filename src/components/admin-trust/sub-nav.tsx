import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

type Href = ComponentProps<typeof Link>['href'];

/** Underlined section tabs as links, so the URL holds the state. */
export function SubNav({
  label,
  tabs,
  current,
}: {
  label: string;
  tabs: { key: string; label: string; href: Href }[];
  current: string;
}) {
  return (
    <nav aria-label={label} className="-mt-md mb-lg overflow-x-auto border-b border-rule">
      <ul className="-mb-px flex gap-md">
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link
              href={tab.href}
              aria-current={tab.key === current ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center border-b-2 text-body-sm whitespace-nowrap transition-colors duration-[250ms]',
                tab.key === current
                  ? 'border-green font-medium text-ink-1'
                  : 'border-transparent text-ink-3 hover:text-ink-1',
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
