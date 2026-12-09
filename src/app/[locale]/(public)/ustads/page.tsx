import { ChevronDownIcon, SlidersHorizontalIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { UstadFilters } from '@/components/ustad/ustad-filters';
import { UstadRow } from '@/components/ustad/ustad-row';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import {
  filtersToQuery,
  hasActiveFilters,
  HOURLY_FEE_CEILINGS,
  HOURLY_FEE_FLOORS,
  listTeachers,
  parseTeacherFilters,
} from '@/lib/api/teachers';
import { getSiteSettings } from '@/lib/api/public-content';
import type { Page, TeacherCard } from '@/lib/api/types';
import { alternatesFor } from '@/lib/site';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ustads');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    // Filtered views share one canonical: the full marketplace.
    alternates: alternatesFor(await getLocale(), '/ustads'),
  };
}

/**
 * The same GET form twice: in a closed disclosure on small screens (so the
 * results come first) and in the sidebar on large ones. No JavaScript needed.
 */
async function Filters({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('ustads.filters');
  const filters = parseTeacherFilters(await searchParams);
  const settings = await getSiteSettings().catch(() => null);
  const shared = {
    filters,
    feeFloors: HOURLY_FEE_FLOORS,
    feeCeilings: HOURLY_FEE_CEILINGS,
    reviewsEnabled: settings?.reviewsEnabled ?? true,
    trialEnabled: settings?.trialEnabled ?? true,
  };
  return (
    <>
      <details className="group rounded-lg border border-rule bg-paper-raised lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-sm px-md text-body font-medium [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-sm">
            <SlidersHorizontalIcon aria-hidden="true" className="size-4 text-ink-3" />
            {t('legend')}
            {hasActiveFilters(filters) && (
              <span aria-hidden="true" className="size-1.5 rotate-45 bg-gold" />
            )}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className="size-4 text-ink-3 transition-transform duration-[250ms] group-open:rotate-180"
          />
        </summary>
        <div className="border-t border-rule p-md">
          <UstadFilters {...shared} idPrefix="m-filter" />
        </div>
      </details>
      <div className="hidden lg:block">
        <UstadFilters {...shared} idPrefix="filter" />
      </div>
    </>
  );
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('ustads.results');
  const filters = parseTeacherFilters(await searchParams);
  const settings = await getSiteSettings().catch(() => null);
  const showRating = settings?.reviewsEnabled ?? true;
  let page: Page<TeacherCard>;
  try {
    page = await listTeachers(filters);
  } catch {
    return (
      <Notice tone="problem" title={t('errorTitle')}>
        <p>{t('errorBody')}</p>
      </Notice>
    );
  }

  if (page.items.length === 0) {
    const filtered = hasActiveFilters(filters);
    return (
      <Notice
        title={filtered ? t('emptyFilteredTitle') : t('emptyTitle')}
        actions={
          filtered ? (
            <ButtonLink href="/ustads" variant="outline">
              {t('backToStart')}
            </ButtonLink>
          ) : undefined
        }
      >
        <p>{filtered ? t('emptyFilteredBody') : t('emptyBody')}</p>
      </Notice>
    );
  }

  const base = filtersToQuery({ ...filters, cursor: undefined });
  return (
    <>
      <div>
        {page.items.map((teacher) => (
          <UstadRow key={teacher.id} teacher={teacher} showRating={showRating} />
        ))}
      </div>
      {(page.nextCursor || filters.cursor) && (
        <nav aria-label={t('pagination')} className="mt-lg flex flex-wrap items-center gap-sm">
          {page.nextCursor && (
            <ButtonLink
              href={{ pathname: '/ustads', query: { ...base, cursor: page.nextCursor } }}
              variant="outline"
            >
              {t('more')}
              <ArrowIcon />
            </ButtonLink>
          )}
          {filters.cursor && (
            <Link
              href={{ pathname: '/ustads', query: base }}
              className="rounded-sm px-2 py-2 text-body-sm text-ink-2 underline-offset-4 hover:underline"
            >
              {t('backToStart')}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

function ResultsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-md border-b border-rule py-lg first:border-t">
          <Skeleton className="size-20 rounded-lg" />
          <div className="flex-1 space-y-sm">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-full max-w-md" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function UstadsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('ustads');
  return (
    <div className="page-container py-xl">
      <header className="max-w-[60ch] space-y-sm pb-xl">
        <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
        <h1 className="headline text-h1">{t('title')}</h1>
        <p className="text-body-lg text-ink-2">{t('intro')}</p>
      </header>
      <div className="grid gap-xl lg:grid-cols-[18rem_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Suspense fallback={<Skeleton className="block h-12 w-full rounded-lg lg:h-96" />}>
            <Filters searchParams={searchParams} />
          </Suspense>
        </aside>
        <section aria-label={t('results.label')} aria-live="polite">
          <Suspense fallback={<ResultsSkeleton label={t('results.loading')} />}>
            <Results searchParams={searchParams} />
          </Suspense>
        </section>
      </div>
    </div>
  );
}
