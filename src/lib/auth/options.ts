import type { Account, NextAuthOptions } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import KeycloakProvider from 'next-auth/providers/keycloak';
import { serverEnv } from '@/lib/env';
import { refreshAccessToken } from './keycloak';
import { SIGN_IN_PATH } from './roles';
import { needsRefresh, tokenFieldsFrom } from './token';

/** Session cookie lifetime. The Keycloak SSO session usually ends it sooner. */
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

function tokensFromAccount(account: Account, token: JWT): JWT {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const refreshExpiresIn = account.refresh_expires_in;
  return {
    ...token,
    ...tokenFieldsFrom({
      access_token: account.access_token ?? '',
      expires_in: account.expires_at ? account.expires_at - nowSeconds : 0,
      refresh_token: account.refresh_token,
      refresh_expires_in: typeof refreshExpiresIn === 'number' ? refreshExpiresIn : undefined,
      id_token: account.id_token,
    }),
    error: undefined,
  };
}

/**
 * Built per request (not at import) so the build does not need secrets.
 *
 * Token refresh happens in the `jwt` callback. Route handlers persist the new
 * cookie; the signed-in shells' session keeper polls /api/auth/session so
 * tokens stay fresh while a tab is open. Roles are not kept here: the API
 * holds them (GET /api/v1/me), so a role change needs no token refresh.
 *
 * SIGN_IN_PATH has no locale; the proxy redirects it to the visitor's locale.
 */
export function authOptions(): NextAuthOptions {
  const env = serverEnv();
  return {
    secret: env.NEXTAUTH_SECRET,
    session: { strategy: 'jwt', maxAge: SESSION_MAX_AGE_SECONDS },
    providers: [
      KeycloakProvider({
        clientId: env.KEYCLOAK_CLIENT_ID,
        clientSecret: env.KEYCLOAK_CLIENT_SECRET,
        issuer: env.KEYCLOAK_ISSUER,
        checks: ['pkce', 'state'],
        authorization: { params: { scope: 'openid profile email' } },
      }),
    ],
    pages: { signIn: SIGN_IN_PATH, error: SIGN_IN_PATH },
    callbacks: {
      async jwt({ token, account }) {
        if (account) return tokensFromAccount(account, token);
        if (token.error) return token;
        return needsRefresh(token) ? refreshAccessToken(token) : token;
      },
      async session({ session, token }) {
        return {
          expires: session.expires,
          user: { name: token.name ?? null, email: token.email ?? null },
          error: token.error,
        };
      },
    },
  };
}
