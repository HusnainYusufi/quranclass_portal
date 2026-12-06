import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { UstadNav } from '@/components/teaching/ustad-nav';

/**
 * Everything the workspace's Client Components translate: the root list
 * (which this layout may not change) plus the teaching namespaces.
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
  'classroom',
  'classEnums',
  'teaching',
] as const;

/** The Ustad workspace (PRD §7, §9, §10, §17): one strip of sections above every page. */
export default async function UstadLayout({ children }: { children: ReactNode }) {
  const messages = await getMessages();
  const picked = Object.fromEntries(NAMESPACES.map((ns) => [ns, messages[ns]]));
  return (
    <NextIntlClientProvider messages={picked}>
      <UstadNav />
      {children}
    </NextIntlClientProvider>
  );
}
