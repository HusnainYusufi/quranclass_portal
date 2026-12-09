import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A titled panel on the staff Ustad pages. */
export function Panel({
  id,
  title,
  action,
  className,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'space-y-md rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg',
        className,
      )}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-sm">
        <h2 id={id} className="text-body font-medium text-ink-1">
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Fact({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-body-sm text-ink-3">{label}</dt>
      <dd dir="auto" className="mt-0.5 text-body-sm whitespace-pre-line text-ink-1">
        {children}
      </dd>
    </div>
  );
}

/** A figure with its label; `tone` flags figures that need attention. */
export function Metric({
  label,
  value,
  hint,
  tone = 'plain',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'plain' | 'good' | 'warn';
}) {
  return (
    <div className="rounded-xl border border-rule bg-paper px-sm py-xs">
      <dt className="text-label text-ink-3">{label}</dt>
      <dd
        className={cn(
          'tabular text-h3 font-semibold',
          tone === 'good' && 'text-green',
          tone === 'warn' && 'text-danger',
          tone === 'plain' && 'text-ink-1',
        )}
      >
        {value}
      </dd>
      {hint && <dd className="text-body-sm text-ink-3">{hint}</dd>}
    </div>
  );
}
