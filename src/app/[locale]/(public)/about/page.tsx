import { CheckIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { SectionHeading } from '@/components/marketing/sections/section-heading';
import { CmsSlot } from '@/components/site/cms-slot';
import { PageIntro } from '@/components/site/page-intro';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { alternatesFor } from '@/lib/site';
import { SITE_SLOTS } from '@/lib/site-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.about');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: alternatesFor(await getLocale(), '/about'),
  };
}

const PRINCIPLES = ['verified', 'safety', 'progress', 'payments', 'languages'] as const;

/**
 * About (PRD §4). The fixed sections describe how the platform works; the
 * mission and vision are staff-written in the CMS ("about" slot) and appear
 * only once published, so this page never invents a mission statement.
 */
export default function AboutPage() {
  const t = useTranslations('site.about');
  const parents = useTranslations('home.parents');
  return (
    <>
      <PageIntro id="about-title" eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')} />

      <Suspense fallback={null}>
        <CmsSlot slug={SITE_SLOTS.about}>
          {(page, body) => (
            <section aria-labelledby="about-story" className="page-container py-xl">
              <div className="grid gap-lg lg:grid-cols-[1fr_2fr]">
                <SectionHeading id="about-story" eyebrow={t('storyTitle')} title={page.title} />
                <div className="max-w-[68ch]">{body}</div>
              </div>
            </section>
          )}
        </CmsSlot>
      </Suspense>

      <section aria-labelledby="about-principles" className="bg-paper-sunken py-2xl">
        <div className="page-container">
          <SectionHeading id="about-principles" title={t('principlesTitle')} />
          <ul className="mt-xl grid gap-px overflow-hidden rounded-xl border border-rule bg-rule md:grid-cols-2 lg:grid-cols-3">
            {PRINCIPLES.map((key) => (
              <li key={key} data-reveal className="flex flex-col gap-sm bg-paper p-lg">
                <CheckIcon aria-hidden="true" className="size-5 text-green" />
                <h3 className="headline text-h3">{t(`${key}Title`)}</h3>
                <p className="text-body-sm text-ink-2">
                  {key === 'safety' ? parents('disclosure') : t(`${key}Body`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="about-cta" className="page-container py-2xl">
        <div className="flex flex-col gap-md rounded-xl border border-rule bg-paper-raised p-lg md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h2 id="about-cta" className="headline text-h3">
              {t('ctaTitle')}
            </h2>
            <p className="text-body text-ink-2">{t('ctaBody')}</p>
          </div>
          <div className="flex flex-wrap gap-sm">
            <ButtonLink href="/contact">
              {t('cta')}
              <ArrowIcon />
            </ButtonLink>
            <ButtonLink href="/ustads" variant="outline">
              {t('ctaSecondary')}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
