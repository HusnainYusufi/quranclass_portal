import type { Metadata } from 'next';
import Link from 'next/link';
import { ThemeScript } from '@/components/theme/theme-script';
import './globals.css';

export const metadata: Metadata = {
  title: 'Page not found · Quran Class',
  robots: { index: false },
};

/**
 * App-wide 404 for URLs that match no route (outside any locale). It bypasses
 * the root layout, so it brings its own document and stylesheet, and offers
 * both languages since the visitor's is unknown.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr" data-theme="light" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-svh bg-background text-foreground antialiased">
        <main className="page-container grid min-h-svh content-center gap-md py-2xl">
          <p className="tabular label-caps text-gold-ink">404 · Quran Class</p>
          <h1 className="max-w-[20ch] headline text-h1">This page isn’t in our register.</h1>
          <p lang="ur" dir="rtl" className="max-w-[40ch] text-body-lg leading-[2.1] text-ink-2">
            یہ صفحہ موجود نہیں۔
          </p>
          <ul className="flex flex-wrap gap-sm">
            <li>
              <Link
                href="/en"
                hrefLang="en"
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-body-sm font-medium text-primary-foreground"
              >
                Go to the home page
              </Link>
            </li>
            <li>
              <Link
                href="/ur"
                hrefLang="ur"
                lang="ur"
                className="inline-flex min-h-11 items-center rounded-md border border-border px-5 text-body-sm"
              >
                اردو میں ہوم پیج
              </Link>
            </li>
          </ul>
        </main>
      </body>
    </html>
  );
}
