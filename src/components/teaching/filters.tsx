import { ArrowRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** A row of filter links; the current one is marked for assistive tech. */
export function FilterTabs({
  label,
  items,
}: {
  label: string;
  items: { key: string; label: string; href: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="mb-md [scrollbar-width:none] overflow-x-auto">
      <ul className="flex min-w-max gap-xs">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border border-rule px-sm text-body-sm text-ink-2 transition-colors duration-[250ms] hover:border-rule-strong hover:text-ink-1',
                'aria-[current=page]:border-green aria-[current=page]:bg-green-tint aria-[current=page]:text-green',
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** "Next page" for cursor-paged lists. */
export function NextPage({ href, children }: { href: string | null; children: ReactNode }) {
  if (!href) return null;
  return (
    <div className="mt-md flex justify-end">
      <Link
        href={href}
        className="inline-flex min-h-11 items-center gap-1 text-body-sm text-green underline-offset-4 hover:underline"
      >
        {children}
        <ArrowRightIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
      </Link>
    </div>
  );
}

/** A designed empty state with a gold lozenge, matching the dashboard panels. */
export function EmptyNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-rule-strong p-lg text-center">
      <span aria-hidden="true" className="mx-auto mb-sm block size-2 rotate-45 bg-gold" />
      <p className="text-body font-medium text-ink-1">{title}</p>
      {children && (
        <div className="mx-auto mt-xs max-w-[48ch] text-body-sm text-ink-3">{children}</div>
      )}
    </div>
  );
}
