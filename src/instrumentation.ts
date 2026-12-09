import type { Instrumentation } from 'next';

/**
 * Server-side error tracking with Sentry. Off unless SENTRY_DSN is set, and
 * the SDK is only loaded then. Request bodies, cookies and auth headers are
 * never collected: forms carry CNIC, phone and bank details (PRD §28).
 */
const dsn = process.env.SENTRY_DSN;

export async function register(): Promise<void> {
  if (!dsn) return;
  const Sentry = await import('@sentry/nextjs');
  const sampleRate = Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0');
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    release: process.env.APP_VERSION || undefined,
    tracesSampleRate: Number.isFinite(sampleRate) ? Math.min(Math.max(sampleRate, 0), 1) : 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpBodies: [],
      httpHeaders: { request: { deny: ['authorization', 'cookie'] }, response: false },
    },
  });
}

/** Errors thrown while rendering, in route handlers and in server actions. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!dsn) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
