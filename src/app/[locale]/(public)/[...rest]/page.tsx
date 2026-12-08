import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CmsArticle } from '@/components/site/cms-article';
import { Skeleton } from '@/components/ui/skeleton';
import { redirect } from '@/i18n/navigation';
import { getCmsPage, type CmsLocale } from '@/lib/api/public-content';
import { isLegalSlug } from '@/lib/legal';
import { isReservedCmsSlug } from '@/lib/site-content';
import { alternatesFor } from '@/lib/site';

type Params = Promise<{ rest: string[] }>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The CMS slug this path names, or null: one lower-case segment only. */
function slugOf(rest: string[]): string | null {
  const [slug, ...more] = rest;
  return slug && more.length === 0 && slug.length <= 120 && SLUG.test(slug) ? slug : null;
}

async function cmsLocale(): Promise<CmsLocale> {
  return (await getLocale()) === 'ur' ? 'ur' : 'en';
}

/**
 * Metadata blocks the response for crawlers, so answering notFound() here gives
 * search engines a real 404 status; the body below streams and would be a 200.
 * An unreachable API is not a 404: the page then shows its error state.
 */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const slug = slugOf((await params).rest);
  if (!slug || isReservedCmsSlug(slug)) notFound();
  if (isLegalSlug(slug)) return {};
  const locale = await cmsLocale();
  let page: Awaited<ReturnType<typeof getCmsPage>>;
  try {
    page = await getCmsPage(slug, locale);
  } catch {
    return {};
  }
  if (!page) notFound();
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? undefined,
    alternates: alternatesFor(locale, `/${slug}`),
  };
}

async function Content({ params }: { params: Params }) {
  const slug = slugOf((await params).rest);
  if (!slug || isReservedCmsSlug(slug)) notFound();
  const locale = await getLocale();
  if (isLegalSlug(slug)) redirect({ href: `/legal/${slug}`, locale });
  const page = await getCmsPage(slug, locale === 'ur' ? 'ur' : 'en').catch(() => null);
  if (!page) notFound();
  return <CmsArticle page={page} locale={locale === 'ur' ? 'ur' : 'en'} />;
}

/**
 * Any other path under a locale: a published CMS page with that slug
 * (admin shows pages as "/{slug}"), otherwise the localized 404.
 */
export default function CatchAll({ params }: { params: Params }) {
  return (
    <div className="page-container max-w-3xl py-xl">
      <Suspense fallback={<Skeleton className="block h-96 rounded-xl" />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}
