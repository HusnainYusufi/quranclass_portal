import type { ReactNode } from 'react';
import { UstadNav } from '@/components/teaching/ustad-nav';
import { AreaIntl } from '@/i18n/area-intl';

/**
 * The Ustad workspace (PRD §7, §9, §10, §17): one strip of sections above
 * every page. It replaces the app layout's client messages with the `ustad`
 * set, which adds the teaching namespaces (src/i18n/client-namespaces.ts).
 */
export default function UstadLayout({ children }: { children: ReactNode }) {
  return (
    <AreaIntl area="ustad">
      <UstadNav />
      {children}
    </AreaIntl>
  );
}
