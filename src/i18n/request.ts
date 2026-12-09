import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { locale as rootLocale } from 'next/root-params';
import { routing } from './routing';

/**
 * Message parts merged over `messages/<locale>.json`, one file per product
 * area (`messages/<locale>/<part>.json`). Each part may add whole namespaces
 * or extend shared ones such as `nav`, `enums` or `problems`; nested objects
 * merge, and a part never removes a base key.
 */
const PARTS = [
  'learner',
  'classroom',
  'admin-ops',
  'admin-trust',
  'site',
  'scheduling',
  'ustad-lifecycle',
  'accounts',
  'finance',
  'lms',
  'admin-platform',
  'reports',
] as const;

type Messages = { [key: string]: string | Messages };

function merge(base: Messages, extra: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const current = out[key];
    out[key] =
      typeof value === 'object' && typeof current === 'object' ? merge(current, value) : value;
  }
  return out;
}

async function loadMessages(locale: string): Promise<Messages> {
  const base = (await import(`../../messages/${locale}.json`)).default as Messages;
  const parts = await Promise.all(
    PARTS.map(
      async (part) => (await import(`../../messages/${locale}/${part}.json`)).default as Messages,
    ),
  );
  return parts.reduce(merge, base);
}

/**
 * Per-request i18n config. The locale comes from the `[locale]` root segment
 * (next/root-params), so pages stay statically renderable. An explicit locale
 * (e.g. `getTranslations({ locale })` in metadata) takes precedence.
 */
export default getRequestConfig(async ({ locale: override }) => {
  const candidate = override ?? (await rootLocale());
  const locale = hasLocale(routing.locales, candidate) ? candidate : routing.defaultLocale;
  return {
    locale,
    timeZone: 'Asia/Karachi',
    messages: await loadMessages(locale),
  };
});
