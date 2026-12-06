import { defineRouting } from 'next-intl/routing';

/**
 * English (LTR) and Urdu (RTL) from launch (PRD §23). Every route carries its
 * locale (`/en/...`, `/ur/...`). Unprefixed URLs are redirected using the
 * NEXT_LOCALE cookie, then the browser's Accept-Language.
 */
export const routing = defineRouting({
  locales: ['en', 'ur'],
  defaultLocale: 'en',
  localePrefix: 'always',
  localeCookie: { name: 'NEXT_LOCALE', maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];

export const LOCALE_DIR: Record<Locale, 'ltr' | 'rtl'> = { en: 'ltr', ur: 'rtl' };

/** Each language's own name, shown in the language switch. */
export const LOCALE_NAME: Record<Locale, string> = { en: 'English', ur: 'اردو' };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (routing.locales as readonly string[]).includes(value);
}
