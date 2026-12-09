/**
 * Which messages each area sends to the browser for its Client Components.
 * Server Components read the full catalogue on the server and need nothing
 * here.
 *
 * One provider per area layout (src/i18n/area-intl.tsx). A nested
 * NextIntlClientProvider replaces its parent's messages instead of adding to
 * them, so there are no smaller providers inside an area: every set below is
 * a superset of `root`, and `ustad` is a superset of `app`.
 *
 * An entry is a namespace (`learner`) or a path inside one (`site.contact`).
 * src/i18n/client-namespaces.test.ts walks every page's imports and fails
 * when a Client Component translates a namespace its area does not send.
 */
const ROOT = [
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
  // Public pages with one form each: /contact and /guardian-consent/<token>.
  'site.contact',
  'account.link',
] as const;

const APP = [
  ...ROOT,
  'account',
  'classEnums',
  'classroom',
  'finance',
  'learner',
  'lifecycle',
  'lms',
  'scheduling',
] as const;

export const CLIENT_NAMESPACES = {
  root: ROOT,
  app: APP,
  ustad: [...APP, 'teaching'],
  admin: [
    ...ROOT,
    'account',
    'adminOps',
    'adminPlatform',
    'adminTrust',
    'classroom',
    'finance',
    'learner',
    'lifecycle',
    'lms',
    'observe',
  ],
  classroom: [...ROOT, 'classEnums', 'classroom', 'lms', 'teaching'],
} as const satisfies Record<string, readonly string[]>;

export type ClientArea = keyof typeof CLIENT_NAMESPACES;

type Catalogue = { [key: string]: unknown };

/** True when `path` (e.g. `site.contact.title`) is sent by an entry of `area`. */
export function isSent(area: ClientArea, path: string) {
  return CLIENT_NAMESPACES[area].some((entry) => path === entry || path.startsWith(`${entry}.`));
}

/** The part of the catalogue an area sends to the browser. */
export function pickClientMessages(messages: Catalogue, area: ClientArea): Catalogue {
  const entries: readonly string[] = CLIENT_NAMESPACES[area];
  // A whole namespace already carries its paths: `account` covers `account.link`.
  const kept = entries.filter(
    (entry) => !entries.some((other) => other !== entry && entry.startsWith(`${other}.`)),
  );
  const out: Catalogue = {};
  for (const entry of kept) {
    const keys = entry.split('.');
    let source: unknown = messages;
    for (const key of keys) source = (source as Catalogue | undefined)?.[key];
    if (source === undefined) continue;
    let target = out;
    for (const key of keys.slice(0, -1)) target = (target[key] ??= {}) as Catalogue;
    target[keys.at(-1)!] = source;
  }
  return out;
}
