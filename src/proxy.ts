import { getToken } from 'next-auth/jwt';
import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, routing } from '@/i18n/routing';
import { isSessionDead } from '@/lib/auth/token';
import { contentSecurityPolicy } from '@/lib/security/csp';

const handleI18nRouting = createIntlMiddleware(routing);

/** First path segment after the locale that needs a signed-in user. */
const SIGNED_IN_SECTIONS = new Set(['app', 'admin', 'onboarding', 'dashboard', 'classroom']);

/**
 * 1. Locale routing: unprefixed URLs are redirected to `/en/...` or `/ur/...`.
 * 2. Optimistic auth: signed-out users opening a signed-in section go to
 *    sign-in. Roles live in the API (GET /me), so pages check them on the
 *    server; this proxy only reads the session cookie and makes no network calls.
 * 3. Content Security Policy on every page (src/lib/security/csp.ts).
 */
export async function proxy(request: NextRequest) {
  const response = await route(request);
  const csp = contentSecurityPolicy();
  response.headers.set(csp.name, csp.value);
  return response;
}

async function route(request: NextRequest) {
  const response = handleI18nRouting(request);
  if (response.headers.has('location')) return response;

  const { pathname, search } = request.nextUrl;
  const [, locale, section] = pathname.split('/');
  if (!isLocale(locale) || !section || !SIGNED_IN_SECTIONS.has(section)) return response;

  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (token && !isSessionDead(token)) return response;

  const signIn = new URL(`/${locale}/signin`, request.url);
  signIn.searchParams.set('callbackUrl', `${pathname}${search}`);
  return NextResponse.redirect(signIn);
}

export const config = {
  // Everything except API routes, Next.js internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
