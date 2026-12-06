import type { routing } from '@/i18n/routing';
import type base from '../../messages/en.json';
import type adminOps from '../../messages/en/admin-ops.json';
import type adminTrust from '../../messages/en/admin-trust.json';
import type classroom from '../../messages/en/classroom.json';
import type learner from '../../messages/en/learner.json';

// Mirrors the deep merge in src/i18n/request.ts: an intersection keeps nested
// keys from every part, so a missing key still fails `pnpm typecheck`.
type Messages = typeof base &
  typeof learner &
  typeof classroom &
  typeof adminOps &
  typeof adminTrust;

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: Messages;
  }
}
