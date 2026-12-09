import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Hero } from '@/components/marketing/hero';
import { Faq } from '@/components/marketing/sections/faq';
import { FeaturedUstads } from '@/components/marketing/sections/featured-ustads';
import { FinalCta } from '@/components/marketing/sections/final-cta';
import { ForParents } from '@/components/marketing/sections/for-parents';
import { HowItWorks } from '@/components/marketing/sections/how-it-works';
import { Pricing } from '@/components/marketing/sections/pricing';
import { Programs } from '@/components/marketing/sections/programs';
import { Testimonials } from '@/components/marketing/sections/testimonials';
import { UstadBand } from '@/components/marketing/sections/ustad-band';
import { Reveal } from '@/components/motion/reveal';
import { Announcement } from '@/components/site/announcement';
import { JsonLd } from '@/components/site/json-ld';
import { alternatesFor, localizedPath, siteUrl } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternatesFor(await getLocale(), '/') };
}

/** Organization and WebSite structured data, with the marketplace as the site search. */
async function SiteJsonLd() {
  const locale = await getLocale();
  const t = await getTranslations('meta');
  const origin = siteUrl().origin;
  const home = `${origin}${localizedPath(locale, '/')}`;
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'EducationalOrganization',
            '@id': `${origin}/#organization`,
            name: 'Quran Class',
            url: home,
            logo: `${origin}/icon.svg`,
            description: t('description'),
          },
          {
            '@type': 'WebSite',
            '@id': `${origin}/#website`,
            name: 'Quran Class',
            url: home,
            inLanguage: locale,
            publisher: { '@id': `${origin}/#organization` },
            potentialAction: {
              '@type': 'SearchAction',
              target: `${origin}${localizedPath(locale, '/ustads')}?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ],
      }}
    />
  );
}

/**
 * Home (PRD §4). Static shell; the CMS banner, Ustad cards, live rates,
 * testimonials and FAQs come from the API (cached for a few minutes).
 */
export default function HomePage() {
  return (
    <>
      <SiteJsonLd />
      <Suspense fallback={null}>
        <Announcement />
      </Suspense>
      <Hero />
      <Reveal>
        <Programs />
        <FeaturedUstads />
        <HowItWorks />
        <Pricing />
        <ForParents />
        <Suspense fallback={null}>
          <Testimonials />
        </Suspense>
        <Suspense fallback={null}>
          <Faq />
        </Suspense>
        <UstadBand />
        <FinalCta />
      </Reveal>
    </>
  );
}
