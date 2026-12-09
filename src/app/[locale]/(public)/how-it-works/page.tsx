import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { HowItWorks } from '@/components/marketing/sections/how-it-works';
import { Programs } from '@/components/marketing/sections/programs';
import { SectionHeading } from '@/components/marketing/sections/section-heading';
import { Reveal } from '@/components/motion/reveal';
import { CmsSlot } from '@/components/site/cms-slot';
import { PageIntro } from '@/components/site/page-intro';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { getSiteSettings } from '@/lib/api/public-content';
import { alternatesFor } from '@/lib/site';
import { SITE_SLOTS } from '@/lib/site-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.howItWorks');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: alternatesFor(await getLocale(), '/how-it-works'),
  };
}

const CLASS_POINTS = ['class1', 'class2', 'class3'] as const;

/** The trial call to action, only while trial classes are switched on. */
async function TrialBand() {
  const t = await getTranslations('site.howItWorks');
  const settings = await getSiteSettings().catch(() => null);
  if (settings && !settings.trialEnabled) return null;
  return (
    <section aria-labelledby="hiw-trial" className="page-container pb-2xl">
      <div className="flex flex-col gap-md rounded-xl bg-green p-lg text-on-green md:flex-row md:items-center md:justify-between">
        <div className="max-w-[52ch] space-y-1">
          <h2 id="hiw-trial" className="headline text-h3">
            {t('trialTitle')}
          </h2>
          <p className="text-body opacity-90">{t('trialBody')}</p>
        </div>
        <ButtonLink
          href={{ pathname: '/ustads', query: { trial: 'true' } }}
          variant="secondary"
          className="bg-paper text-ink-1 hover:bg-paper-raised"
        >
          {t('trialCta')}
          <ArrowIcon />
        </ButtonLink>
      </div>
    </section>
  );
}

/** How it works (PRD §4, §8): the booking steps, programs and the class itself. */
export default function HowItWorksPage() {
  const t = useTranslations('site.howItWorks');
  const parents = useTranslations('home.parents');
  return (
    <>
      <PageIntro id="hiw-title" eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')}>
        <ButtonLink href="/ustads" size="lg">
          {t('ustadsCta')}
          <ArrowIcon />
        </ButtonLink>
      </PageIntro>
      <Reveal>
        <HowItWorks />

        <Suspense fallback={null}>
          <CmsSlot slug={SITE_SLOTS.howItWorks}>
            {(page, body) => (
              <section aria-labelledby="hiw-more" className="page-container py-xl">
                <div className="grid gap-lg lg:grid-cols-[1fr_2fr]">
                  <SectionHeading id="hiw-more" title={page.title} />
                  <div className="max-w-[68ch]">{body}</div>
                </div>
              </section>
            )}
          </CmsSlot>
        </Suspense>

        <section aria-labelledby="hiw-class" className="page-container py-2xl">
          <SectionHeading id="hiw-class" title={t('classTitle')} />
          <ul className="mt-xl grid gap-lg md:grid-cols-3">
            {CLASS_POINTS.map((point, index) => (
              <li key={point} data-reveal className="space-y-xs border-t border-rule pt-md">
                <span className="tabular label-caps text-gold-ink">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="headline text-h3">{t(`${point}Title`)}</h3>
                <p className="text-body-sm text-ink-2">{t(`${point}Body`)}</p>
              </li>
            ))}
          </ul>
          <aside
            aria-labelledby="hiw-safety"
            className="mt-xl rounded-xl border border-rule bg-paper-sunken p-md"
          >
            <h3 id="hiw-safety" className="label-caps text-ink-3">
              {t('safetyTitle')}
            </h3>
            <p className="mt-xs max-w-[72ch] text-body-sm text-ink-2">{parents('disclosure')}</p>
          </aside>
        </section>

        <Programs />

        <Suspense fallback={null}>
          <TrialBand />
        </Suspense>
      </Reveal>
    </>
  );
}
