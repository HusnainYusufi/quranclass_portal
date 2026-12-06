'use client';

import { SessionProvider } from 'next-auth/react';
import type { ReactNode } from 'react';

/** Access tokens live about 5 minutes; poll a little more often than that. */
const REFETCH_SECONDS = 4 * 60;

/**
 * Keeps the session cookie fresh while a signed-in page is open: each poll of
 * /api/auth/session runs the jwt callback, which refreshes and re-saves tokens.
 * Also provides `useSession().update()` for onboarding.
 */
export function SessionKeeper({ children }: { children: ReactNode }) {
  return (
    <SessionProvider refetchInterval={REFETCH_SECONDS} refetchOnWindowFocus>
      {children}
    </SessionProvider>
  );
}
