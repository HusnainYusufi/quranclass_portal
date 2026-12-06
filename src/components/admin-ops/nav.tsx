import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

type Href = ComponentProps<typeof Link>['href'];
type Query = Record<string, string | undefined>;

function clean(query: Query): Record<string, string> {
  return Object.fromEntries(
    Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

export interface SectionLink {
  key: string;
  href: string;
  label: string;
}

/** Pages inside one admin module, as an underlined tab row. */
export function SectionNav({ links, current }: { links: SectionLink[]; current: string }) {
  const t = useTranslations('adminOps.nav');
  if (links.length < 2) return null;
  return (
    <nav aria-label={t('label')} className="-mx-md -mt-md mb-lg overflow-x-auto px-md">
      <ul className="flex gap-lg border-b border-rule">
        {links.map((link) => {
          const active = link.key === current;
          return (
            <li key={link.key}>
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  '-mb-px inline-flex min-h-11 items-center border-b-2 text-body-sm whitespace-nowrap transition-colors duration-[250ms]',
                  active
                    ? 'border-green font-medium text-ink-1'
                    : 'border-transparent text-ink-3 hover:border-rule-strong hover:text-ink-1',
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Status filter as pill links; the URL holds the state, so it works without JavaScript. */
export function StatusTabs<S extends string>({
  pathname,
  statuses,
  current,
  label,
  query = {},
  withAll = true,
}: {
  pathname: string;
  statuses: readonly S[];
  current: S | 'all';
  label: (status: S) => string;
  query?: Query;
  withAll?: boolean;
}) {
  const t = useTranslations('adminOps.common');
  const tabs: (S | 'all')[] = withAll ? [...statuses, 'all'] : [...statuses];
  return (
    <nav aria-label={t('filterLabel')} className="-mx-md mb-md overflow-x-auto px-md">
      <ul className="flex gap-xs">
        {tabs.map((tab) => (
          <li key={tab}>
            <Link
              href={{ pathname, query: clean({ ...query, status: tab }) }}
              aria-current={tab === current ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border px-4 text-body-sm whitespace-nowrap transition-colors',
                tab === current
                  ? 'border-green bg-green text-on-green'
                  : 'border-rule text-ink-2 hover:border-ink-3',
              )}
            >
              {tab === 'all' ? t('all') : label(tab)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Keyset paging: back to the first page, or on to the next. */
export function Pager({
  pathname,
  query,
  cursor,
  nextCursor,
}: {
  pathname: string;
  query: Query;
  cursor?: string;
  nextCursor: string | null;
}) {
  const t = useTranslations('adminOps.common');
  if (!cursor && !nextCursor) return null;
  return (
    <div className="mt-md flex justify-between gap-sm">
      {cursor ? (
        <ButtonLink href={{ pathname, query: clean(query) }} variant="ghost">
          {t('first')}
        </ButtonLink>
      ) : (
        <span />
      )}
      {nextCursor && (
        <ButtonLink
          href={{ pathname, query: clean({ ...query, cursor: nextCursor }) }}
          variant="outline"
        >
          {t('next')}
        </ButtonLink>
      )}
    </div>
  );
}

/** A small "filtered" banner with a way back to the full list. */
export function FilterBanner({ text, clearHref }: { text: string; clearHref: Href }) {
  const t = useTranslations('adminOps.common');
  return (
    <p className="mb-md flex flex-wrap items-center gap-sm rounded-lg bg-gold-tint px-md py-sm text-body-sm text-ink-1">
      {text}
      <Link href={clearHref} className="font-medium text-green underline-offset-4 hover:underline">
        {t('clearFilter')}
      </Link>
    </p>
  );
}
