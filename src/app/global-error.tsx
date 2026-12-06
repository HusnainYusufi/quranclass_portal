'use client';

import './globals.css';

/**
 * Last-resort error page, used when the root layout itself fails. It renders
 * its own document, so it imports the stylesheet and uses system fonts.
 * Translations are unavailable here, so it speaks both languages.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" dir="ltr" data-theme="light">
      <body className="min-h-svh bg-background text-foreground antialiased">
        <title>Something went wrong · Quran Class</title>
        <main className="page-container grid min-h-svh content-center gap-md py-2xl">
          <p className="label-caps text-gold-ink">Quran Class</p>
          <h1 className="max-w-[18ch] headline text-h1">Something went wrong on our side.</h1>
          <p className="max-w-[46ch] text-body-lg text-ink-2">Please try again in a moment.</p>
          <p lang="ur" dir="rtl" className="max-w-[46ch] text-body-lg leading-[2.1] text-ink-2">
            ہماری طرف سے کچھ خرابی ہوئی۔ براہ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔
          </p>
          <div>
            <button
              type="button"
              onClick={() => retry()}
              className="min-h-11 rounded-md bg-primary px-5 text-body-sm font-medium text-primary-foreground"
            >
              Try again · دوبارہ کوشش کریں
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
