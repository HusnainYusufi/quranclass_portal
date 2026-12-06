import 'server-only';
import { getToken } from 'next-auth/jwt';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { cache } from 'react';
import { serverEnv } from '@/lib/env';
import { refreshAccessToken } from './keycloak';
import { isSessionDead, needsRefresh } from './token';

export interface AuthContext {
  user: { name: string | null; email: string | null };
  /** Server-side only. Never pass it to a Client Component. */
  accessToken: string;
}

/**
 * The signed-in user for this request, or null. Reads the encrypted session
 * cookie directly and refreshes an expiring access token for this render. The
 * refreshed cookie is persisted by /api/auth/session (see SessionKeeper).
 * Deduplicated per request with React `cache`. Roles are not here: use
 * getViewer() (lib/auth/viewer.ts), which asks the API.
 */
export const getAuth = cache(async (): Promise<AuthContext | null> => {
  const env = serverEnv();
  const jar = await cookies();
  const request = new NextRequest(env.NEXTAUTH_URL, { headers: { cookie: jar.toString() } });
  let token = await getToken({ req: request, secret: env.NEXTAUTH_SECRET });
  if (!token || isSessionDead(token)) return null;
  if (needsRefresh(token)) {
    token = await refreshAccessToken(token);
    if (token.error) return null;
  }
  if (!token.accessToken) return null;
  return {
    user: { name: token.name ?? null, email: token.email ?? null },
    accessToken: token.accessToken,
  };
});

/** The ID token, passed to Keycloak as `id_token_hint` on sign-out. */
export async function getIdToken(): Promise<string | undefined> {
  const env = serverEnv();
  const jar = await cookies();
  const request = new NextRequest(env.NEXTAUTH_URL, { headers: { cookie: jar.toString() } });
  const token = await getToken({ req: request, secret: env.NEXTAUTH_SECRET });
  return token?.idToken;
}
