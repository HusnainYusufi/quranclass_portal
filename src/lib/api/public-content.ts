import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { ApiProblemError, ApiUnavailableError } from './errors';
import type { PackageView } from './bookings';
import type { Faq } from './cms';
import type { Page, TeacherCard } from './types';

/**
 * Public website data, cached for a few minutes ('use cache'). Pages built
 * from it are static and refresh in the background, so the public site does
 * not call the API once per visitor. Only anonymous, non-personal reads live
 * here: nothing reads cookies or request headers.
 *
 * A 404 is cached as `null` (an unpublished page stays cheap); other failures
 * throw and are not cached, so the next request retries.
 */

export type CmsLocale = 'en' | 'ur';

export interface SiteSettings {
  reviewsEnabled: boolean;
  trialEnabled: boolean;
}

export interface CmsPage {
  id: string;
  slug: string;
  locale: CmsLocale;
  title: string;
  /** Markdown. */
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt: string | null;
  updatedAt: string;
}

export interface CmsPageSummary {
  slug: string;
  locale: CmsLocale;
  title: string;
  seoDescription: string | null;
  publishedAt: string | null;
  updatedAt: string;
}

export interface Testimonial {
  id: string;
  locale: CmsLocale;
  authorName: string;
  authorRole: string | null;
  quote: string;
  sortOrder: number;
  published: boolean;
}

export interface RateRange {
  currency: string;
  minHourlyMinor: number;
  maxHourlyMinor: number;
}

const TIMEOUT_MS = 8_000;
/** Pages of 50; the sitemap stops after this many Ustads or posts. */
const SITEMAP_MAX_ITEMS = 2_000;

function apiBase(): string {
  const base = process.env.API_BASE_URL;
  if (!base) throw new ApiUnavailableError('API_BASE_URL is not set');
  return base.replace(/\/+$/, '');
}

async function getJson<T>(
  path: string,
  query: Record<string, string | number | undefined> = {},
): Promise<T | null> {
  const url = new URL(`${apiBase()}/${path.replace(/^\/+/, '')}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json, application/problem+json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new ApiUnavailableError(`API request failed: GET ${url.pathname}`, { cause: error });
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new ApiProblemError({
      type: 'about:blank',
      title: response.statusText || 'Request failed',
      status: response.status,
    });
  }
  return (await response.json()) as T;
}

/** Reviews and trial switches (GET /settings/public). Null when unknown. */
export async function getSiteSettings(): Promise<SiteSettings | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag('settings');
  return getJson<SiteSettings>('/settings/public');
}

/**
 * A published CMS page, in `locale` or else in English (the API falls back).
 * Null when no published page has this slug.
 */
export async function getCmsPage(slug: string, locale: CmsLocale): Promise<CmsPage | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag('cms', `cms-page-${slug}`);
  return getJson<CmsPage>(`/cms/pages/${encodeURIComponent(slug)}`, { locale });
}

/** Every published page (both languages), for the sitemap. */
export async function listCmsPages(): Promise<CmsPageSummary[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('cms');
  return (await getJson<CmsPageSummary[]>('/cms/pages')) ?? [];
}

export async function listTestimonials(locale: CmsLocale): Promise<Testimonial[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('cms');
  return ((await getJson<Testimonial[]>('/cms/testimonials', { locale })) ?? []).filter(
    (item) => item.published,
  );
}

export async function listPublishedFaqs(locale: CmsLocale): Promise<Faq[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('cms');
  return ((await getJson<Faq[]>('/cms/faqs', { locale })) ?? [])
    .filter((faq) => faq.published)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Active packages, in the order staff set. */
export async function listPublicPackages(): Promise<PackageView[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('catalog');
  return ((await getJson<PackageView[]>('/packages')) ?? [])
    .filter((pkg) => pkg.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * The lowest and highest approved hourly rate among live Ustads, from the
 * marketplace's own fee sort. Null when no Ustad has an hourly rate yet.
 */
export async function getRateRange(): Promise<RateRange | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag('teachers');
  const [low, high] = await Promise.all([
    getJson<Page<TeacherCard>>('/teachers', { sort: 'price-asc', limit: 1 }),
    getJson<Page<TeacherCard>>('/teachers', { sort: 'price-desc', limit: 1 }),
  ]);
  const min = low?.items[0]?.rates;
  const max = high?.items[0]?.rates;
  if (!min?.hourlyMinor || !max?.hourlyMinor) return null;
  return {
    currency: min.currency,
    minHourlyMinor: min.hourlyMinor,
    maxHourlyMinor: max.hourlyMinor,
  };
}

/** Ids of every listed Ustad, for the sitemap. */
export async function listTeacherIdsForSitemap(): Promise<string[]> {
  'use cache';
  cacheLife('hours');
  cacheTag('teachers');
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await getJson<Page<TeacherCard>>('/teachers', { limit: 50, cursor });
    if (!page) break;
    ids.push(...page.items.map((teacher) => teacher.id));
    cursor = page.nextCursor ?? undefined;
  } while (cursor && ids.length < SITEMAP_MAX_ITEMS);
  return ids;
}

/** Published blog posts in one language, for the sitemap. */
export async function listBlogSlugsForSitemap(
  locale: CmsLocale,
): Promise<{ slug: string; updatedAt: string }[]> {
  'use cache';
  cacheLife('hours');
  cacheTag('cms');
  const posts: { slug: string; updatedAt: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await getJson<{
      items: { slug: string; updatedAt: string }[];
      nextCursor: string | null;
    }>('/cms/blog', { locale, limit: 50, cursor });
    if (!page) break;
    posts.push(...page.items.map((post) => ({ slug: post.slug, updatedAt: post.updatedAt })));
    cursor = page.nextCursor ?? undefined;
  } while (cursor && posts.length < SITEMAP_MAX_ITEMS);
  return posts;
}
