import type { MetadataRoute } from 'next';
import {
  listBlogSlugsForSitemap,
  listCmsPages,
  listTeacherIdsForSitemap,
} from '@/lib/api/public-content';
import { routing } from '@/i18n/routing';
import { LEGAL_SLUGS } from '@/lib/legal';
import { isReservedCmsSlug } from '@/lib/site-content';
import { localizedPath, siteUrl } from '@/lib/site';

/** Public pages that exist in every language, with how often they change. */
const STATIC_PATHS: readonly [string, MetadataRoute.Sitemap[number]['changeFrequency'], number][] =
  [
    ['/', 'daily', 1],
    ['/ustads', 'daily', 0.9],
    ['/how-it-works', 'monthly', 0.7],
    ['/pricing', 'weekly', 0.7],
    ['/about', 'monthly', 0.6],
    ['/become-an-ustad', 'monthly', 0.6],
    ['/faq', 'weekly', 0.5],
    ['/help', 'monthly', 0.5],
    ['/contact', 'yearly', 0.4],
    ['/blog', 'weekly', 0.5],
    ['/verify', 'yearly', 0.3],
  ];

/** Survives an API outage: the static pages are always listed. */
async function settle<T>(work: Promise<T>, fallback: T): Promise<T> {
  try {
    return await work;
  } catch {
    return fallback;
  }
}

/**
 * /sitemap.xml: static pages, policies, Ustad profiles, blog posts and other
 * published CMS pages, each with its language alternates (hreflang).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteUrl().origin;
  const url = (locale: string, path: string) => `${origin}${localizedPath(locale, path)}`;
  const everyLanguage = (path: string) => ({
    languages: Object.fromEntries(routing.locales.map((l) => [l, url(l, path)])),
  });
  const entry = (
    path: string,
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'],
    priority: number,
    lastModified?: string,
  ): MetadataRoute.Sitemap =>
    routing.locales.map((locale) => ({
      url: url(locale, path),
      lastModified,
      changeFrequency,
      priority,
      alternates: everyLanguage(path),
    }));

  const [teacherIds, pages, ...blogs] = await Promise.all([
    settle(listTeacherIdsForSitemap(), []),
    settle(listCmsPages(), []),
    ...routing.locales.map((locale) =>
      settle(listBlogSlugsForSitemap(locale === 'ur' ? 'ur' : 'en'), []),
    ),
  ]);

  const legal = new Set<string>(LEGAL_SLUGS);
  const pageUpdated = new Map<string, string>();
  for (const page of pages) {
    const seen = pageUpdated.get(page.slug);
    if (!seen || page.updatedAt > seen) pageUpdated.set(page.slug, page.updatedAt);
  }

  return [
    ...STATIC_PATHS.flatMap(([path, frequency, priority]) => entry(path, frequency, priority)),
    // Policies are listed even before they are published; the placeholder is noindex.
    ...LEGAL_SLUGS.flatMap((slug) =>
      entry(`/legal/${slug}`, 'monthly', 0.3, pageUpdated.get(slug)),
    ),
    ...teacherIds.flatMap((id) => entry(`/ustads/${id}`, 'weekly', 0.8)),
    ...[...pageUpdated.entries()]
      .filter(([slug]) => !legal.has(slug) && !isReservedCmsSlug(slug))
      .flatMap(([slug, updatedAt]) => entry(`/${slug}`, 'monthly', 0.4, updatedAt)),
    // A post may exist in one language only, so each is listed under its own.
    ...routing.locales.flatMap((locale, index) =>
      (blogs[index] ?? []).map((post) => ({
        url: url(locale, `/blog/${post.slug}`),
        lastModified: post.updatedAt,
        changeFrequency: 'monthly' as const,
        priority: 0.5,
      })),
    ),
  ];
}
