/** Network calls to Keycloak. Server-only code paths; not used by the proxy. */
import type { JWT } from 'next-auth/jwt';
import { unstable_rethrow } from 'next/navigation';
import { serverEnv } from '@/lib/env';
import { tokenFieldsFrom, type KeycloakTokenResponse } from './token';

const REQUEST_TIMEOUT_MS = 8_000;

/**
 * Exchanges the refresh token for new tokens. When Keycloak rejects the refresh
 * token, the token is marked with an error, which sends the user back to
 * sign-in. Temporary failures leave the token unchanged.
 */
export async function refreshAccessToken(token: JWT): Promise<JWT> {
  if (!token.refreshToken) return { ...token, error: 'RefreshTokenError' };
  const env = serverEnv();
  try {
    const response = await fetch(`${env.KEYCLOAK_ISSUER}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: env.KEYCLOAK_CLIENT_ID,
        client_secret: env.KEYCLOAK_CLIENT_SECRET,
        refresh_token: token.refreshToken,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    // 400/401: the refresh token is expired or revoked, so the session is over.
    if (response.status === 400 || response.status === 401) {
      return { ...token, error: 'RefreshTokenError' };
    }
    // Anything else is temporary: keep the session and try again next time.
    if (!response.ok) return token;
    const body = (await response.json()) as KeycloakTokenResponse;
    return { ...token, ...tokenFieldsFrom(body, token), error: undefined };
  } catch (error) {
    unstable_rethrow(error);
    // Keycloak unreachable or timed out: temporary, keep the session.
    return token;
  }
}

/** Keycloak end-session URL. Signing out there ends the SSO session too. */
export function endSessionUrl(idToken: string | undefined): string {
  const env = serverEnv();
  const url = new URL(`${env.KEYCLOAK_ISSUER}/protocol/openid-connect/logout`);
  url.searchParams.set('post_logout_redirect_uri', env.NEXTAUTH_URL);
  url.searchParams.set('client_id', env.KEYCLOAK_CLIENT_ID);
  if (idToken) url.searchParams.set('id_token_hint', idToken);
  return url.toString();
}
