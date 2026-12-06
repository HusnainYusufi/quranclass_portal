import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';

export function ListSkeleton() {
  return (
    <div className="space-y-md" aria-hidden="true">
      <Skeleton className="h-12 w-64" />
      <Skeleton className="h-11 w-full max-w-xl" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-md" aria-hidden="true">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-12 w-80" />
      <div className="grid gap-md lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </div>
  );
}

export function NotFoundNotice({
  backHref,
  backLabel,
}: {
  backHref: ComponentProps<typeof Link>['href'];
  backLabel: string;
}) {
  const t = useTranslations('adminOps.common');
  return (
    <Notice
      title={t('notFoundTitle')}
      actions={
        <ButtonLink href={backHref} variant="outline">
          {backLabel}
        </ButtonLink>
      }
    >
      <p>{t('notFoundBody')}</p>
    </Notice>
  );
}

/** "Back to …" above a detail page title. */
export function BackLink({
  href,
  children,
}: {
  href: ComponentProps<typeof Link>['href'];
  children: string;
}) {
  return (
    <Link
      href={href}
      className="mb-sm inline-flex min-h-11 items-center gap-1.5 text-body-sm text-ink-3 transition-colors hover:text-ink-1"
    >
      <span aria-hidden="true" className="rtl:-scale-x-100">
        ←
      </span>
      {children}
    </Link>
  );
}

/** Detail page title row. */
export function DetailHeader({
  eyebrow,
  title,
  meta,
  actions,
}: {
  eyebrow: string;
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-lg flex flex-wrap items-end justify-between gap-md">
      <div className="min-w-0 space-y-xs">
        <p className="label-caps text-gold-ink">{eyebrow}</p>
        <h1 className="headline text-h2 break-words" dir="auto">
          {title}
        </h1>
        {meta && (
          <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-3">{meta}</div>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-sm">{actions}</div>}
    </header>
  );
}
