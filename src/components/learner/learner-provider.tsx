import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

/**
 * Namespaces the learner area's Client Components translate: the root
 * layout's set plus `learner`. The root provider only ships its own list, so
 * this nested provider adds ours for everything rendered below it.
 */
const NAMESPACES = [
  'common',
  'language',
  'errors',
  'problems',
  'auth',
  'onboarding',
  'enums',
  'languages',
  'app',
  'application',
  'ustadProfile',
  'review',
  'settings',
  'learner',
] as const;

export async function LearnerProvider({ children }: { children: ReactNode }) {
  const messages = await getMessages();
  const picked = Object.fromEntries(NAMESPACES.map((ns) => [ns, messages[ns]]));
  return <NextIntlClientProvider messages={picked}>{children}</NextIntlClientProvider>;
}
