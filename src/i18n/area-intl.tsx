import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages, type ClientArea } from './client-namespaces';

/**
 * Sends an area's client messages (src/i18n/client-namespaces.ts) to the
 * browser. Use it once, in the area's layout: a provider nested inside it
 * would replace these messages instead of adding to them.
 */
export async function AreaIntl({ area, children }: { area: ClientArea; children: ReactNode }) {
  const messages = await getMessages();
  return (
    <NextIntlClientProvider
      messages={
        pickClientMessages(messages, area) as Parameters<
          typeof NextIntlClientProvider
        >[0]['messages']
      }
    >
      {children}
    </NextIntlClientProvider>
  );
}
