import type { ReactNode } from 'react';
import { OpsIntl } from '@/components/admin-ops/ops-intl';

export default function Layout({ children }: { children: ReactNode }) {
  return <OpsIntl>{children}</OpsIntl>;
}
