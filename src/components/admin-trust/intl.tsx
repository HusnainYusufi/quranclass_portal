import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

/** Sections of the `adminTrust` namespace a page's Client Components may read. */
export type TrustSection =
  | 'board'
  | 'sessions'
  | 'support'
  | 'cms'
  | 'reviews'
  | 'staff'
  | 'people'
  | 'audit'
  | 'curriculum'
  | 'assessments'
  | 'certificates';

/** Namespaces from the root client catalogue that shared admin components use. */
const SHARED = ['common', 'problems', 'enums', 'review'] as const;

type Catalogue = Record<string, unknown>;

/**
 * Sends the admin-trust messages a page's Client Components need, on top of
 * the shared ones. A nested provider replaces its parent's messages, so the
 * shared namespaces are passed again. Server Components read the full
 * catalogue and do not need this.
 */
export async function TrustIntl({
  sections,
  children,
}: {
  sections: readonly TrustSection[];
  children: ReactNode;
}) {
  const messages = (await getMessages()) as Catalogue;
  const trust = (messages.adminTrust ?? {}) as Catalogue;
  const picked: Catalogue = Object.fromEntries(SHARED.map((ns) => [ns, messages[ns]]));
  picked.adminTrust = Object.fromEntries(
    ['common', 'enums', ...sections].map((section) => [section, trust[section]]),
  );
  return (
    <NextIntlClientProvider
      messages={picked as Parameters<typeof NextIntlClientProvider>[0]['messages']}
    >
      {children}
    </NextIntlClientProvider>
  );
}
