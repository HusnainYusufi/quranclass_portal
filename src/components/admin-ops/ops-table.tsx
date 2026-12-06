import { ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Numbers align to the inline end and use tabular figures. */
  numeric?: boolean;
  /** Hidden below this width on the stacked mobile layout too. */
  hideBelow?: 'sm' | 'md' | 'lg';
  /** Holds buttons: kept above the row link so they stay clickable. */
  interactive?: boolean;
  className?: string;
}

interface OpsTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Makes the first column a link that covers the whole row. */
  rowHref?: (row: T) => string;
  /** Accessible name for the row-link column. */
  openLabel?: string;
}

const HIDE: Record<NonNullable<Column<unknown>['hideBelow']>, string> = {
  sm: 'max-sm:hidden',
  md: 'max-md:hidden',
  lg: 'max-lg:hidden',
};

/**
 * Dense staff table. On small screens each row becomes a card: the first
 * column is the card title and the rest are label–value lines.
 */
export function OpsTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  rowHref,
  openLabel,
}: OpsTableProps<T>) {
  const [first, ...rest] = columns;
  if (!first) return null;
  return (
    <div className="overflow-hidden rounded-2xl border border-rule bg-paper-raised">
      <table className="w-full text-body-sm max-md:block">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-rule bg-paper-sunken/50 text-ink-3 max-md:sr-only">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-md py-sm font-medium',
                  column.numeric ? 'text-end' : 'text-start',
                  column.hideBelow && HIDE[column.hideBelow],
                )}
              >
                {column.header}
              </th>
            ))}
            {rowHref && (
              <th scope="col" className="w-10 px-md py-sm">
                <span className="sr-only">{openLabel}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule max-md:block">
          {rows.map((row) => {
            const href = rowHref?.(row);
            return (
              <tr
                key={rowKey(row)}
                className={cn(
                  'relative max-md:grid max-md:gap-1 max-md:px-md max-md:py-sm',
                  href && 'transition-colors hover:bg-paper-sunken/40',
                )}
              >
                <td className={cn('px-md py-sm align-top max-md:p-0', first.className)}>
                  {href ? (
                    <Link
                      href={href}
                      className="font-medium text-ink-1 after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:ring-[3px] after:focus-visible:ring-ring/50"
                    >
                      {first.cell(row)}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink-1">{first.cell(row)}</span>
                  )}
                </td>
                {rest.map((column) => (
                  <td
                    key={column.key}
                    data-label={column.header}
                    className={cn(
                      'px-md py-sm align-top text-ink-2',
                      'max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-md max-md:p-0',
                      'max-md:before:text-ink-3 max-md:before:content-[attr(data-label)]',
                      column.numeric && 'tabular md:text-end',
                      column.hideBelow && HIDE[column.hideBelow],
                      column.interactive && 'relative z-10 max-md:pt-xs',
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
                {href && (
                  <td className="px-md py-sm align-top text-ink-3 max-md:hidden">
                    <ChevronRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
