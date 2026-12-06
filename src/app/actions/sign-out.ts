'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { endSessionUrl } from '@/lib/auth/keycloak';
import { getIdToken } from '@/lib/auth/session';

/** Auth.js session cookie, possibly split into numbered chunks. */
const SESSION_COOKIE = /^(__Secure-)?next-auth\.session-token(\.\d+)?$/;

/**
 * Clears the portal session, then ends the Keycloak SSO session so the next
 * sign-in asks for a password again. A Server Action, so it is protected
 * against cross-site requests.
 */
export async function signOutAction(): Promise<never> {
  const idToken = await getIdToken();
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (SESSION_COOKIE.test(name)) {
      jar.delete({ name, path: '/', secure: name.startsWith('__Secure-') });
    }
  }
  redirect(endSessionUrl(idToken));
}
