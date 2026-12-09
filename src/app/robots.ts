import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

/**
 * /robots.txt: the public site is crawlable; signed-in areas, the classroom
 * and API routes are not. Individual certificate pages carry their own
 * noindex.
 */
export default function robots(): MetadataRoute.Robots {
  const origin = siteUrl().origin;
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/*/app',
          '/*/admin',
          '/*/classroom',
          '/*/onboarding',
          '/*/dashboard',
          '/*/signin',
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
