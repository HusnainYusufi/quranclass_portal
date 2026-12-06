import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SessionKeeper } from '@/components/auth/session-keeper';

/**
 * Namespaces the classroom's Client Components translate. This subtree gets
 * its own provider so the root layout's list stays untouched.
 */
const NAMESPACES = [
  'common',
  'errors',
  'problems',
  'enums',
  'classroom',
  'classEnums',
  'teaching',
] as const;

/**
 * The classroom is full-screen and outside the app shell: no sidebar, no
 * bottom bar, nothing between the learner and the lesson. The session is
 * kept fresh because a class outlives an access token.
 */
export default async function ClassroomLayout({ children }: { children: ReactNode }) {
  const messages = await getMessages();
  const picked = Object.fromEntries(NAMESPACES.map((ns) => [ns, messages[ns]]));
  return (
    <SessionKeeper>
      <NextIntlClientProvider messages={picked}>{children}</NextIntlClientProvider>
    </SessionKeeper>
  );
}
