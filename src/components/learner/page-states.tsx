import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';

/** The API could not be reached or refused unexpectedly. */
export function LoadError({ as = 'h2' }: { as?: 'h1' | 'h2' | 'h3' }) {
  const t = useTranslations('learner.common');
  return (
    <Notice as={as} tone="problem" title={t('loadError')}>
      <p>{t('loadErrorBody')}</p>
    </Notice>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="space-y-lg">
      <div className="space-y-sm">
        <Skeleton className="block h-4 w-28" />
        <Skeleton className="block h-10 w-72 max-w-full" />
      </div>
      <div className="divide-y divide-rule rounded-xl border border-rule">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-md p-md">
            <Skeleton className="size-11 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="block h-4 w-1/3" />
              <Skeleton className="block h-3.5 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-lg">
      <div className="space-y-sm">
        <Skeleton className="block h-4 w-28" />
        <Skeleton className="block h-10 w-96 max-w-full" />
      </div>
      <Skeleton className="block h-20 rounded-xl" />
      <div className="grid gap-md lg:grid-cols-[1fr_20rem]">
        <Skeleton className="block h-72 rounded-xl" />
        <Skeleton className="block h-56 rounded-xl" />
      </div>
    </div>
  );
}

/** A titled section on a detail page. */
export function Section({
  title,
  children,
  action,
  id,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-xl border border-rule bg-paper-raised p-md">
      <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
        <h2 className="text-body font-medium text-ink-1">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
