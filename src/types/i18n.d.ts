import type { routing } from '@/i18n/routing';
import type base from '../../messages/en.json';
import type accounts from '../../messages/en/accounts.json';
import type adminOps from '../../messages/en/admin-ops.json';
import type adminPlatform from '../../messages/en/admin-platform.json';
import type adminTrust from '../../messages/en/admin-trust.json';
import type classroom from '../../messages/en/classroom.json';
import type finance from '../../messages/en/finance.json';
import type learner from '../../messages/en/learner.json';
import type lms from '../../messages/en/lms.json';
import type reports from '../../messages/en/reports.json';
import type scheduling from '../../messages/en/scheduling.json';
import type site from '../../messages/en/site.json';
import type ustadLifecycle from '../../messages/en/ustad-lifecycle.json';

// Mirrors the deep merge in src/i18n/request.ts: an intersection keeps nested
// keys from every part, so a missing key still fails `pnpm typecheck`.
type Messages = typeof base &
  typeof learner &
  typeof classroom &
  typeof adminOps &
  typeof adminTrust &
  typeof adminPlatform &
  typeof site &
  typeof scheduling &
  typeof ustadLifecycle &
  typeof accounts &
  typeof finance &
  typeof lms &
  typeof reports;

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: Messages;
  }
}
