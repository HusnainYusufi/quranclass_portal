import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  /**
   * What the browser sees from /api/auth/session. Never add tokens here.
   * Roles are not in the session: they come from GET /api/v1/me.
   */
  interface Session {
    user: Pick<NonNullable<DefaultSession['user']>, 'name' | 'email'>;
    error?: 'RefreshTokenError';
  }
}

declare module 'next-auth/jwt' {
  /** Contents of the encrypted session cookie. Server-side only. */
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    idToken?: string;
    /** Epoch milliseconds. */
    accessTokenExpiresAt?: number;
    /** Epoch milliseconds. Absent when Keycloak does not report it. */
    refreshTokenExpiresAt?: number;
    error?: 'RefreshTokenError';
  }
}
