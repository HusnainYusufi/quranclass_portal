import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { SectionHeading } from '@/components/marketing/sections/section-heading';
import { CmsSlot } from '@/components/site/cms-slot';
import { PageIntro } from '@/components/site/page-intro';
import { PackageList, RateRangeLine } from '@/components/site/pricing-live';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getSiteSettings } from '@/lib/api/public-content';
import { alternatesFor } from '@/lib/site';
import { SITE_SLOTS } from '@/lib/site-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.pricingPage');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: alternatesFor(await getLocale(), '/pricing'),
  };
}

async function Packages() {
  const settings = await getSiteSettings().catch(() => null);
  return <PackageList trialEnabled={settings?.trialEnabled ?? true} />;
}

/**
 * Pricing (PRD §4, §9). Every figure comes from the API: the packages staff
 * set up and the live range of approved Ustad rates. No example prices.
 */
export default function PricingPage() {
  const t = useTranslations('site.pricingPage');
  const p = useTranslations('site.pricing');
  const home = useTranslations('home.pricing');
  return (
    <>
      <PageIntro id="pricing-title" eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')}>
        <Suspense fallback={<Skeleton className="block h-6 w-72" />}>
          <RateRangeLine className="tabular text-body font-medium text-ink-1" />
        </Suspense>
        <ButtonLink href="/ustads" size="lg">
          {p('seeUstads')}
          <ArrowIcon />
        </ButtonLink>
      </PageIntro>

      <section aria-labelledby="pricing-packages" className="page-container py-xl">
        <SectionHeading id="pricing-packages" title={p('packagesTitle')} body={p('priceNote')} />
        <div className="mt-lg">
          <Suspense fallback={<Skeleton className="block h-48 rounded-xl" />}>
            <Packages />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={null}>
        <CmsSlot slug={SITE_SLOTS.pricing}>
          {(page, body) => (
            <section aria-labelledby="pricing-more" className="page-container py-xl">
              <div className="grid gap-lg lg:grid-cols-[1fr_2fr]">
                <SectionHeading id="pricing-more" title={page.title} />
                <div className="max-w-[68ch]">{body}</div>
              </div>
            </section>
          )}
        </CmsSlot>
      </Suspense>

      <section className="page-container grid gap-md py-2xl md:grid-cols-2">
        <div className="space-y-sm rounded-xl border border-rule bg-paper-raised p-lg">
          <h2 className="headline text-h3">{t('methodsTitle')}</h2>
          <p className="text-body text-ink-2">{t('methodsBody')}</p>
          <p className="text-body-sm text-ink-3">
            {[home('jazzcash'), home('easypaisa'), home('bank')].join(' · ')}
          </p>
        </div>
        <div className="space-y-sm rounded-xl border border-rule bg-paper-raised p-lg">
          <h2 className="headline text-h3">{t('refundsTitle')}</h2>
          <p className="text-body text-ink-2">{t('refundsBody')}</p>
          <Link
            href="/legal/refunds"
            className="inline-flex items-center gap-1 text-body-sm font-medium text-green underline-offset-4 hover:underline"
          >
            {t('refundsLink')}
            <ArrowIcon className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
