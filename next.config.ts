import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// The Content-Security-Policy is set per request in src/proxy.ts, because the
// origins it allows differ between staging and production.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value:
      'geolocation=(), payment=(), usb=(), camera=(self), microphone=(self), display-capture=(self), screen-wake-lock=(self), fullscreen=(self)',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // Browsers ignore HSTS over plain HTTP, so local development is unaffected.
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Self-contained server for the Docker image (Dockerfile): node server.js.
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The root layout sits under the dynamic [locale] segment, so unmatched URLs
    // need an app-wide 404 (app/global-not-found.tsx).
    globalNotFound: true,
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default withNextIntl(nextConfig);
