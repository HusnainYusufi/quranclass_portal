import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { SectionHeading } from '@/components/marketing/sections/section-heading';
import { CmsSlot } from '@/components/site/cms-slot';
import { PageIntro } from '@/components/site/page-intro';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import type { Faq } from '@/lib/api/cms';
import { listPublishedFaqs } from '@/lib/api/public-content';
import { LEGAL_SLUGS } from '@/lib/legal';
import { alternatesFor } from '@/lib/site';
import { SITE_SLOTS } from '@/lib/site-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.help');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: alternatesFor(await getLocale(), '/help'),
  };
}

const GUIDES = [
  { key: 'guideFind', href: '/ustads' },
  { key: 'guideHow', href: '/how-it-works' },
  { key: 'guidePricing', href: '/pricing' },
  { key: 'guideTeach', href: '/become-an-ustad' },
  { key: 'guideVerify', href: '/verify' },
] as const;

/** Published FAQ categories with their first questions; the full list is on /faq. */
async function Topics() {
  const t = await getTranslations('site.help');
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  let faqs: Faq[];
  try {
    faqs = await listPublishedFaqs(locale);
  } catch {
    await connection();
    faqs = [];
  }
  if (faqs.length === 0) {
    return <p className="text-body text-ink-2">{t('topicsEmpty')}</p>;
  }
  const groups = new Map<string, Faq[]>();
  for (const faq of faqs) groups.set(faq.category, [...(groups.get(faq.category) ?? []), faq]);
  return (
    <ul className="grid gap-md md:grid-cols-2 lg:grid-cols-3">
      {[...groups.entries()].map(([category, list]) => (
        <li key={category} className="flex flex-col gap-sm rounded-xl border border-rule p-lg">
          <h3 className="headline text-h3" dir="auto">
            {category}
          </h3>
          <p className="tabular text-body-sm text-ink-3">
            {t('topicCount', { count: list.length })}
          </p>
          <ul className="space-y-1 text-body-sm text-ink-2">
            {list.slice(0, 3).map((faq) => (
              <li key={faq.id} dir="auto">
                {faq.question}
              </li>
            ))}
          </ul>
          <Link
            href="/faq"
            className="mt-auto inline-flex items-center gap-1 pt-sm text-body-sm font-medium text-green underline-offset-4 hover:underline"
          >
            {t('allQuestions')}
            <ArrowIcon className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Help centre (PRD §4): FAQs by topic, guides, policies and a way to reach staff. */
export default function HelpPage() {
  const t = useTranslations('site.help');
  const legal = useTranslations('legal');
  return (
    <>
      <PageIntro id="help-title" eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')} />

      <Suspense fallback={null}>
        <CmsSlot slug={SITE_SLOTS.help}>
          {(_page, body) => <div className="page-container max-w-[68ch] pb-xl">{body}</div>}
        </CmsSlot>
      </Suspense>

      <section aria-labelledby="help-topics" className="page-container py-xl">
        <SectionHeading id="help-topics" title={t('topicsTitle')} />
        <div className="mt-lg">
          <Suspense fallback={<Skeleton className="block h-48 rounded-xl" />}>
            <Topics />
          </Suspense>
        </div>
      </section>

      <section className="page-container grid gap-xl py-xl md:grid-cols-2">
        <nav aria-labelledby="help-guides">
          <h2 id="help-guides" className="headline text-h3">
            {t('guidesTitle')}
          </h2>
          <ul className="mt-sm divide-y divide-rule border-y border-rule">
            {GUIDES.map((guide) => (
              <li key={guide.key}>
                <Link
                  href={guide.href}
                  className="flex min-h-12 items-center justify-between gap-sm py-sm text-body text-ink-1 hover:text-green"
                >
                  {t(guide.key)}
                  <ArrowIcon className="size-4 text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="help-policies">
          <h2 id="help-policies" className="headline text-h3">
            {t('policiesTitle')}
          </h2>
          <ul className="mt-sm divide-y divide-rule border-y border-rule">
            {LEGAL_SLUGS.map((slug) => (
              <li key={slug}>
                <Link
                  href={`/legal/${slug}`}
                  className="flex min-h-12 items-center justify-between gap-sm py-sm text-body text-ink-1 hover:text-green"
                >
                  {legal(slug)}
                  <ArrowIcon className="size-4 text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <section aria-labelledby="help-contact" className="page-container py-2xl">
        <div className="flex flex-col gap-md rounded-xl bg-paper-sunken p-lg md:flex-row md:items-center md:justify-between">
          <div className="max-w-[56ch] space-y-1">
            <h2 id="help-contact" className="headline text-h3">
              {t('contactTitle')}
            </h2>
            <p className="text-body text-ink-2">{t('contactBody')}</p>
          </div>
          <div className="flex flex-wrap gap-sm">
            <ButtonLink href="/contact">{t('contactCta')}</ButtonLink>
            <ButtonLink href="/app/support/new" variant="outline">
              {t('ticketCta')}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
