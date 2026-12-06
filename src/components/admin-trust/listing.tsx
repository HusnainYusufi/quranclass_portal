import { ChevronRightIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

type Href = ComponentProps<typeof Link>['href'];

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The first value of a search param. */
export function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** A search param narrowed to a known list of values. */
export function pick<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
): T | undefined {
  const raw = one(value);
  return allowed.find((item) => item === raw);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuidParam(value: string | string[] | undefined): string | undefined {
  const raw = one(value);
  return raw && UUID.test(raw) ? raw : undefined;
}

/** Drops empty values, so links and API queries stay clean. */
export function compact<T extends Record<string, unknown>>(query: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  ) as Partial<T>;
}

export interface Chip {
  key: string;
  label: string;
  href: Href;
  current: boolean;
  /** Draws attention, for example safeguarding. */
  alert?: boolean;
}

/** Queue tabs as links, so the URL holds the state and they work without JavaScript. */
export function FilterChips({ label, chips }: { label: string; chips: Chip[] }) {
  return (
    <nav aria-label={label} className="-mx-md mb-md overflow-x-auto px-md">
      <ul className="flex gap-xs">
        {chips.map((chip) => (
          <li key={chip.key}>
            <Link
              href={chip.href}
              aria-current={chip.current ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-body-sm whitespace-nowrap transition-colors duration-[250ms]',
                chip.current
                  ? chip.alert
                    ? 'border-danger bg-danger text-destructive-foreground'
                    : 'border-green bg-green text-on-green'
                  : 'border-rule text-ink-2 hover:border-ink-3',
              )}
            >
              {chip.alert && !chip.current && (
                <span aria-hidden="true" className="size-1.5 rotate-45 bg-danger" />
              )}
              {chip.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Keyset paging: back to the first page, or on to the next. */
export function Pager({
  first,
  next,
  firstLabel,
  nextLabel,
}: {
  first?: Href;
  next?: Href;
  firstLabel: string;
  nextLabel: string;
}) {
  if (!first && !next) return null;
  return (
    <div className="mt-md flex justify-between gap-sm">
      {first ? (
        <ButtonLink href={first} variant="ghost">
          {firstLabel}
        </ButtonLink>
      ) : (
        <span />
      )}
      {next && (
        <ButtonLink href={next} variant="outline">
          {nextLabel}
        </ButtonLink>
      )}
    </div>
  );
}

/** The framed table every admin list uses. Columns hide on small screens with `hidden sm:table-cell`. */
export function DataTable({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-rule bg-paper-raised">
      <table className="w-full text-body-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={cn('px-md py-sm text-start font-medium whitespace-nowrap', className)}
    >
      {children}
    </th>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-rule bg-paper-sunken/50 text-start text-ink-3">
      <tr>{children}</tr>
    </thead>
  );
}

/** A row whose first link covers the whole row, with a trailing chevron. */
export function RowLink({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium text-ink-1 after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:ring-[3px] after:focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}

export function RowChevron() {
  return (
    <td className="w-10 px-md py-sm text-ink-3">
      <ChevronRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
    </td>
  );
}

/** A shortened identifier with the full value for copy and screen readers. */
export function ShortId({ id, className }: { id: string; className?: string }) {
  return (
    <span dir="ltr" title={id} className={cn('font-mono text-[0.8125rem] text-ink-3', className)}>
      {id.slice(0, 8)}
    </span>
  );
}

/** A term and its value in a detail panel. */
export function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-md gap-y-0.5 border-b border-rule py-2 last:border-b-0">
      <dt className="text-body-sm text-ink-3">{term}</dt>
      <dd className="text-body-sm text-ink-1">{children}</dd>
    </div>
  );
}
