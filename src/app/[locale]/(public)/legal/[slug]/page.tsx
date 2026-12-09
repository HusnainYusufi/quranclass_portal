import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { CmsArticle } from '@/components/site/cms-article';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { getCmsPage, type CmsLocale, type CmsPage } from '@/lib/api/public-content';
import { isLegalSlug, LEGAL_SLUGS } from '@/lib/legal';
import { alternatesFor } from '@/lib/site';

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }));
}

async function cmsLocale(): Promise<CmsLocale> {
  return (await getLocale()) === 'ur' ? 'ur' : 'en';
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  if (!isLegalSlug(slug)) return {};
  const locale = await cmsLocale();
  const t = await getTranslations('legal');
  const page = await getCmsPage(slug, locale).catch(() => null);
  return {
    title: page?.seoTitle ?? page?.title ?? t(slug),
    description: page?.seoDescription ?? undefined,
    alternates: alternatesFor(locale, `/legal/${slug}`),
    // An unpublished policy is a placeholder: keep it out of search results.
    robots: page ? undefined : { index: false, follow: true },
  };
}

/**
 * Policy pages (PRD §4, AC-33): the published CMS page with this slug, in
 * the visitor's language or else English. Until staff publish one, a clear
 * "being finalised" notice, never invented policy text.
 */
async function Policy({ slug }: { slug: string }) {
  const locale = await cmsLocale();
  const t = await getTranslations();
  let page: CmsPage | null;
  try {
    page = await getCmsPage(slug, locale);
  } catch {
    // Render at request time instead of baking the error into the static page.
    await connection();
    return (
      <Notice as="h1" tone="problem" title={t('site.cms.errorTitle')}>
        <p>{t('site.cms.errorBody')}</p>
      </Notice>
    );
  }
  if (!page) {
    return (
      <>
        <p className="label-caps text-gold-ink">{t('legal.eyebrow')}</p>
        <h1 className="mt-sm mb-lg headline text-h1">
          {t(`legal.${slug as (typeof LEGAL_SLUGS)[number]}`)}
        </h1>
        <Notice
          title={t('site.cms.pendingTitle')}
          actions={
            <ButtonLink href="/contact" variant="outline">
              {t('site.cms.contactCta')}
            </ButtonLink>
          }
        >
          <p>{t('site.cms.pendingBody')}</p>
        </Notice>
      </>
    );
  }
  return <CmsArticle page={page} locale={locale} eyebrow={t('legal.eyebrow')} />;
}

export default async function LegalPage({ params }: { params: Params }) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  return (
    <div className="page-container max-w-3xl py-xl">
      <Suspense fallback={<Skeleton className="block h-96 rounded-xl" />}>
        <Policy slug={slug} />
      </Suspense>
    </div>
  );
}
