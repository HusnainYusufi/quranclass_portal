import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A label–value list for detail pages. */
export function Facts({
  items,
  className,
}: {
  items: { label: string; value: ReactNode; hidden?: boolean }[];
  className?: string;
}) {
  return (
    <dl className={cn('grid gap-x-lg gap-y-sm sm:grid-cols-[minmax(9rem,auto)_1fr]', className)}>
      {items
        .filter((item) => !item.hidden)
        .map((item) => (
          <div key={item.label} className="contents">
            <dt className="text-body-sm text-ink-3">{item.label}</dt>
            <dd className="text-body-sm text-ink-1 max-sm:mb-xs">{item.value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** A titled block on a detail page. */
export function Block({
  title,
  children,
  actions,
  className,
  tone = 'plain',
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  tone?: 'plain' | 'warn' | 'bad';
}) {
  return (
    <section
      className={cn(
        'rounded-2xl border bg-paper-raised p-md sm:p-lg',
        tone === 'plain' && 'border-rule',
        tone === 'warn' && 'border-warn/50 bg-warn/5',
        tone === 'bad' && 'border-danger/40 bg-danger/5',
        className,
      )}
    >
      <div className="mb-md flex flex-wrap items-center justify-between gap-sm">
        <h2 className="text-body font-medium text-ink-1">{title}</h2>
        {actions && <div className="flex flex-wrap gap-xs">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** One headline figure. */
export function Stat({
  label,
  value,
  note,
  tone = 'plain',
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: 'plain' | 'act';
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-md',
        tone === 'act' ? 'border-gold/50 bg-gold-tint' : 'border-rule bg-paper-raised',
      )}
    >
      <p className="text-body-sm text-ink-3">{label}</p>
      <p className="mt-1 headline tabular text-h3 text-ink-1">{value}</p>
      {note && <p className="mt-1 text-body-sm text-ink-3">{note}</p>}
    </div>
  );
}
