import type { Metadata } from 'next';
import { routing } from '@/i18n/routing';

/**
 * Public origin of the website, for canonical URLs, hreflang, the sitemap
 * and Open Graph. SITE_URL wins (the marketing domain); otherwise the portal's
 * own NEXTAUTH_URL. Read without strict validation so `next build` works
 * without secrets.
 */
export function siteUrl(): URL {
  const raw = process.env.SITE_URL || process.env.NEXTAUTH_URL || 'http://localhost:3300';
  try {
    return new URL(raw);
  } catch {
    return new URL('http://localhost:3300');
  }
}

/** "/en/ustads" for a path without the locale prefix ("/ustads", "" for home). */
export function localizedPath(locale: string, path: string): string {
  const clean = path === '/' ? '' : path.replace(/\/+$/, '');
  return `/${locale}${clean}`;
}

/**
 * Canonical and hreflang alternates for a public page that exists in every
 * language. Resolved against metadataBase (set in the root layout).
 */
export function alternatesFor(locale: string, path: string): Metadata['alternates'] {
  const languages: Record<string, string> = Object.fromEntries(
    routing.locales.map((l) => [l, localizedPath(l, path)]),
  );
  languages['x-default'] = localizedPath(routing.defaultLocale, path);
  return { canonical: localizedPath(locale, path), languages };
}

/** Serialises JSON-LD for a <script> tag; `<` is escaped so content cannot close it. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
