import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PanelProps {
  title: string;
  /** Shown while the feature has no data yet. */
  empty?: string;
  children?: ReactNode;
  className?: string;
}

/** A titled dashboard panel with a designed empty state. */
export function Panel({ title, empty, children, className }: PanelProps) {
  return (
    <section className={cn('rounded-xl border border-rule bg-paper-raised p-md', className)}>
      <h2 className="mb-sm text-body font-medium text-ink-1">{title}</h2>
      {children ?? (
        <p className="flex gap-sm text-body-sm text-ink-3">
          <span aria-hidden="true" className="mt-2 block size-1.5 shrink-0 rotate-45 bg-gold" />
          {empty}
        </p>
      )}
    </section>
  );
}
