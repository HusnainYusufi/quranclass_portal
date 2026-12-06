/**
 * Pure helpers for the session token: no network, no Next.js imports, so the
 * proxy can use them.
 */
import type { JWT } from 'next-auth/jwt';

/** Refresh this long before the access token expires, to absorb clock skew. */
const EXPIRY_SKEW_MS = 30_000;

export interface KeycloakTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  refresh_expires_in?: number;
  id_token?: string;
}

export function needsRefresh(token: JWT, now = Date.now()): boolean {
  return !token.accessTokenExpiresAt || now >= token.accessTokenExpiresAt - EXPIRY_SKEW_MS;
}

/** True when the token can no longer be refreshed and the user must sign in. */
export function isSessionDead(token: JWT, now = Date.now()): boolean {
  if (token.error || !token.refreshToken) return true;
  return token.refreshTokenExpiresAt !== undefined && now >= token.refreshTokenExpiresAt;
}

/** Builds the session token fields from a Keycloak token response. */
export function tokenFieldsFrom(
  response: KeycloakTokenResponse,
  previous?: JWT,
  now = Date.now(),
): Pick<
  JWT,
  'accessToken' | 'refreshToken' | 'idToken' | 'accessTokenExpiresAt' | 'refreshTokenExpiresAt'
> {
  return {
    accessToken: response.access_token,
    // Keycloak may omit a new refresh token; keep the old one then.
    refreshToken: response.refresh_token ?? previous?.refreshToken,
    idToken: response.id_token ?? previous?.idToken,
    accessTokenExpiresAt: now + response.expires_in * 1000,
    refreshTokenExpiresAt: response.refresh_expires_in
      ? now + response.refresh_expires_in * 1000
      : previous?.refreshTokenExpiresAt,
  };
}
