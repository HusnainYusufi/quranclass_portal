/**
 * Browser error tracking with Sentry. NEXT_PUBLIC_SENTRY_DSN is inlined at
 * build time; without it nothing loads. The SDK is fetched after the page is
 * interactive, so it never delays first paint. One image serves staging and
 * production, so the environment comes from the host name.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

function environment(): string {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return 'development';
  return host.includes('staging') ? 'staging' : 'production';
}

if (dsn) {
  void import('@sentry/nextjs').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: environment(),
      tracesSampleRate: 0,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpBodies: [],
        urlQueryParams: false,
      },
    });
  });
}
