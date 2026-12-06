import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { SignInPanel } from '@/components/auth/sign-in-panel';
import { getAuth } from '@/lib/auth/session';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const KNOWN_ERRORS = [
  'OAuthSignin',
  'OAuthCallback',
  'SessionRequired',
  'SessionRejected',
] as const;
type KnownError = (typeof KNOWN_ERRORS)[number];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return { title: t('metaTitle'), robots: { index: false } };
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Same-origin paths only, so sign-in cannot be used as an open redirect. */
function safeCallback(value: string | undefined, fallback: string): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  return value;
}

async function Panel({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const locale = await getLocale();
  const t = await getTranslations('auth');
  const callbackUrl = safeCallback(first(params.callbackUrl), `/${locale}/dashboard`);
  const rawError = first(params.error);
  const error = rawError
    ? (KNOWN_ERRORS.find((known) => known === rawError) ?? 'Default')
    : undefined;

  // Already signed in and nothing went wrong: skip the round trip to Keycloak.
  if (!error && (await getAuth())) redirect(callbackUrl);

  const errorMessage: Record<KnownError | 'Default', string> = {
    OAuthSignin: t('errorOAuthSignin'),
    OAuthCallback: t('errorOAuthCallback'),
    SessionRequired: t('errorSessionRequired'),
    SessionRejected: t('errorSessionRejected'),
    Default: t('errorDefault'),
  };

  return (
    <SignInPanel
      callbackUrl={callbackUrl}
      locale={locale}
      register={first(params.register) === '1'}
      error={error ? errorMessage[error] : undefined}
    />
  );
}

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('auth');
  return (
    <div className="mx-auto max-w-md space-y-lg pt-xl">
      <header className="space-y-sm">
        <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
        <h1 className="headline text-h2">{t('title')}</h1>
      </header>
      <Suspense fallback={<p className="text-body text-ink-2">{t('preparing')}</p>}>
        <Panel searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
