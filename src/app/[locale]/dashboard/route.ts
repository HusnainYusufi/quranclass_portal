import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, routing } from '@/i18n/routing';
import { ApiProblemError } from '@/lib/api/errors';
import { getMe } from '@/lib/api/me';
import { homePathFor, SIGN_IN_PATH, toRoles } from '@/lib/auth/roles';
import { getAuth } from '@/lib/auth/session';

/**
 * /[locale]/dashboard sends a signed-in user to their home area, as a real
 * HTTP redirect. Sign-in's default callback lands here.
 */
export async function GET(request: NextRequest, { params }: RouteContext<'/[locale]/dashboard'>) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : routing.defaultLocale;
  const to = (path: string) => NextResponse.redirect(new URL(`/${locale}${path}`, request.url));

  if (!(await getAuth())) return to(`${SIGN_IN_PATH}?callbackUrl=/${locale}/dashboard`);
  try {
    const me = await getMe();
    return to(
      homePathFor({
        roles: toRoles(me.roles),
        accountType: me.accountType,
        onboarded: me.onboarded,
      }),
    );
  } catch (error) {
    if (error instanceof ApiProblemError && error.status === 401) {
      return to(`${SIGN_IN_PATH}?error=SessionRejected`);
    }
    // The app home shows the failure with a way to retry.
    return to('/app');
  }
}
