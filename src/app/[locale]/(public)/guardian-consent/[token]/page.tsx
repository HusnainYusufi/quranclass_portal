import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { GuardianLinkDecision } from '@/components/account/guardian-link-decision';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { getGuardianLink } from '@/lib/api/account';
import type { GuardianLinkView } from '@/lib/api/account-shared';
import { ApiProblemError } from '@/lib/api/errors';
import { getViewer } from '@/lib/auth/viewer';

type Params = Promise<{ token: string }>;

const TOKEN = /^[0-9a-f-]{36}\.[0-9a-f]{64}$/;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.link');
  // The token is a credential: keep the page out of indexes and referrers.
  return {
    title: t('metaTitle'),
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

async function Decision({ params }: { params: Params }) {
  const { token } = await params;
  const t = await getTranslations('account.link');
  const tEnums = await getTranslations('enums');
  const locale = await getLocale();
  const format = await getFormatter();
  if (!TOKEN.test(token))
    return (
      <Notice as="h1" tone="problem" title={t('invalidTitle')}>
        <p>{t('invalidBody')}</p>
      </Notice>
    );

  let link: GuardianLinkView;
  try {
    link = await getGuardianLink(token);
  } catch (error) {
    if (error instanceof ApiProblemError && error.status < 500) {
      return (
        <Notice as="h1" tone="problem" title={t('invalidTitle')}>
          <p>{t('invalidBody')}</p>
        </Notice>
      );
    }
    return <Notice as="h1" tone="problem" title={t('loadError')} />;
  }

  if (link.state !== 'PENDING') {
    return (
      <Notice as="h1" title={t(`closed.${link.state}.title`)}>
        <p>{t(`closed.${link.state}.body`, { name: link.learnerFirstName })}</p>
      </Notice>
    );
  }

  const viewer = await getViewer().catch(() => null);
  const self = `/${locale}/guardian-consent/${token}`;
  const state = !viewer ? 'signed-out' : viewer.me.onboarded ? 'ready' : 'needs-onboarding';
  return (
    <article className="space-y-lg">
      <header className="space-y-sm">
        <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
        <h1 className="headline text-h2">{t('title', { name: link.learnerFirstName })}</h1>
        <p className="text-body-lg text-ink-2">
          {t('intro', {
            guardian: link.guardianName,
            name: link.learnerFirstName,
            relation: tEnums(`relation.${link.relation}`),
          })}
        </p>
      </header>
      <section
        aria-labelledby="link-meaning"
        className="space-y-sm rounded-xl border border-rule bg-paper-raised p-md"
      >
        <h2 id="link-meaning" className="font-medium text-ink-1">
          {t('meaningTitle')}
        </h2>
        <ul className="list-inside list-disc space-y-1 text-body-sm text-ink-2">
          <li>{t('meaning.account')}</li>
          <li>{t('meaning.booking')}</li>
          <li>{t('meaning.monitoring')}</li>
          <li>{t('meaning.withdraw')}</li>
        </ul>
        <p className="text-body-sm text-ink-3">
          {t('expires', {
            date: format.dateTime(new Date(link.expiresAt), {
              dateStyle: 'long',
              timeStyle: 'short',
            }),
          })}
        </p>
      </section>
      {viewer && viewer.me.email && (
        <p className="text-body-sm text-ink-3">
          {t('signedInAs')} <span dir="ltr">{viewer.me.email}</span>
        </p>
      )}
      <GuardianLinkDecision
        token={token}
        viewer={state}
        learnerName={link.learnerFirstName}
        signInHref={`/${locale}/signin?callbackUrl=${encodeURIComponent(self)}`}
        onboardingHref={`/onboarding?as=parent&next=${encodeURIComponent(`/guardian-consent/${token}`)}`}
      />
      <p className="text-body-sm text-ink-3">{t('unknown')}</p>
    </article>
  );
}

/** The page behind the link a minor's guardian receives by email and SMS (PRD §5, §28). */
export default function GuardianConsentPage({ params }: { params: Params }) {
  return (
    <div className="mx-auto max-w-2xl px-md py-2xl">
      <Suspense
        fallback={
          <div className="space-y-md">
            <Skeleton className="block h-10 w-80" />
            <Skeleton className="block h-48 w-full rounded-xl" />
          </div>
        }
      >
        <Decision params={params} />
      </Suspense>
    </div>
  );
}
