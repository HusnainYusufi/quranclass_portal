import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Amiri_Quran, Inter, Noto_Nastaliq_Urdu } from 'next/font/google';
import { notFound } from 'next/navigation';
import { locale as rootLocale } from 'next/root-params';
import type { ReactNode } from 'react';
import { ThemeScript } from '@/components/theme/theme-script';
import { Toaster } from '@/components/ui/sonner';
import { LOCALE_DIR, routing } from '@/i18n/routing';
import '../globals.css';

/** English UI. Variable, with the optical-size axis for display cuts. */
const inter = Inter({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-inter',
  display: 'swap',
});

/** Urdu UI. Loaded only where Urdu text renders. */
const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ['arabic'],
  variable: '--font-nastaliq',
  display: 'swap',
  preload: false,
});

/** Quranic text only (see docs/DESIGN.md, "Quranic text"). */
const amiriQuran = Amiri_Quran({
  weight: '400',
  subsets: ['arabic'],
  variable: '--font-amiri-quran',
  display: 'swap',
  preload: false,
});

/**
 * Namespaces Client Components translate. Only these are sent to the browser;
 * Server Components read the full catalogue on the server.
 */
const CLIENT_NAMESPACES = [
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
] as const;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations('meta');
  return {
    title: { default: t('title'), template: t('titleTemplate') },
    description: t('description'),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}`])),
    },
    openGraph: { locale: locale === 'ur' ? 'ur_PK' : 'en_PK', siteName: t('title') },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F8F5' },
    { media: '(prefers-color-scheme: dark)', color: '#09120D' },
  ],
};

export default async function LocaleLayout({ children }: { children: ReactNode }) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations('common');
  const messages = await getMessages();
  const clientMessages = Object.fromEntries(CLIENT_NAMESPACES.map((ns) => [ns, messages[ns]]));

  return (
    <html
      lang={locale}
      dir={LOCALE_DIR[locale]}
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} ${nastaliq.variable} ${amiriQuran.variable}`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-svh bg-background font-sans text-foreground antialiased">
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {t('skipToContent')}
        </a>
        <NextIntlClientProvider messages={clientMessages}>
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
