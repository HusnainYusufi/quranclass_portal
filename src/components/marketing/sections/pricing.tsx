import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { RateRangeLine } from '@/components/site/pricing-live';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getSiteSettings } from '@/lib/api/public-content';
import { SectionHeading } from './section-heading';

const PLANS = ['hourly', 'monthly', 'custom'] as const;

/** The free-trial band, only while trial classes are switched on (GET /settings/public). */
async function TrialBand() {
  const t = await getTranslations('home.pricing');
  const settings = await getSiteSettings().catch(() => null);
  if (settings && !settings.trialEnabled) return null;
  return (
    <div
      data-reveal
      className="mt-md flex flex-col gap-md rounded-xl bg-green p-lg text-on-green md:flex-row md:items-center md:justify-between"
    >
      <div className="max-w-[52ch] space-y-1">
        <h3 className="headline text-h3">{t('trial.name')}</h3>
        <p className="text-body opacity-90">{t('trial.body')}</p>
      </div>
      <ButtonLink
        href={{ pathname: '/ustads', query: { trial: 'true' } }}
        variant="secondary"
        className="bg-paper text-ink-1 hover:bg-paper-raised"
      >
        {t('trial.cta')}
        <ArrowIcon />
      </ButtonLink>
    </div>
  );
}

/**
 * How pricing works, with the live range of approved Ustad rates in place of
 * example figures (PRD §4: pricing from real data).
 */
export function Pricing() {
  const t = useTranslations('home.pricing');
  const site = useTranslations('site.pricing');
  const nav = useTranslations('site.nav');
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="page-container scroll-mt-24 py-2xl"
    >
      <SectionHeading
        id="pricing-title"
        eyebrow={t('eyebrow')}
        title={t('title')}
        body={t('body')}
      />
      <Suspense fallback={<Skeleton className="mt-md block h-7 w-80" />}>
        <RateRangeLine className="mt-md tabular text-body-lg font-medium text-ink-1" />
      </Suspense>
      <ul className="mt-xl grid gap-md md:grid-cols-3">
        {PLANS.map((plan) => (
          <li
            key={plan}
            data-reveal
            className="flex flex-col gap-sm rounded-xl border border-rule bg-paper-raised p-lg"
          >
            <h3 className="headline text-h3">{t(`${plan}.name`)}</h3>
            <p className="text-body text-ink-2">{t(`${plan}.body`)}</p>
          </li>
        ))}
      </ul>
      <Suspense fallback={null}>
        <TrialBand />
      </Suspense>
      <div className="mt-md flex flex-wrap items-center justify-between gap-sm text-body-sm text-ink-3">
        <p>{site('priceNote')}</p>
        <p>
          <span className="font-medium text-ink-2">{t('methods')}: </span>
          {[t('jazzcash'), t('easypaisa'), t('bank')].join(' · ')}
        </p>
      </div>
      <Link
        href="/pricing"
        className="mt-md inline-flex items-center gap-1 text-body-sm font-medium text-green underline-offset-4 hover:underline"
      >
        {nav('pricing')}
        <ArrowIcon className="size-4" />
      </Link>
    </section>
  );
}
