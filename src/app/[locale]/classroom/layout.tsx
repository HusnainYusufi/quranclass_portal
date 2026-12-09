import type { ReactNode } from 'react';
import { SessionKeeper } from '@/components/auth/session-keeper';
import { AreaIntl } from '@/i18n/area-intl';

/**
 * The classroom is full-screen and outside the app shell: no sidebar, no
 * bottom bar, nothing between the learner and the lesson. The session is
 * kept fresh because a class outlives an access token. Its client messages
 * are the `classroom` set in src/i18n/client-namespaces.ts.
 */
export default function ClassroomLayout({ children }: { children: ReactNode }) {
  return (
    <SessionKeeper>
      <AreaIntl area="classroom">{children}</AreaIntl>
    </SessionKeeper>
  );
}
