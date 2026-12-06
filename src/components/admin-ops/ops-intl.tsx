import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

/**
 * Admin operations Client Components need the `adminOps` messages, which the
 * root layout does not send to the browser. This provider adds them to the
 * shared client namespaces for the subtree only.
 */
const NAMESPACES = ['common', 'problems', 'enums', 'review', 'adminOps'] as const;

export async function OpsIntl({ children }: { children: ReactNode }) {
  const messages = await getMessages();
  const picked = Object.fromEntries(NAMESPACES.map((ns) => [ns, messages[ns]]));
  return <NextIntlClientProvider messages={picked}>{children}</NextIntlClientProvider>;
}
