import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CmsSlot } from '@/components/site/cms-slot';
import { ContactForm } from '@/components/site/contact-form';
import { PageIntro } from '@/components/site/page-intro';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { alternatesFor } from '@/lib/site';
import { SITE_SLOTS } from '@/lib/site-content';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.contact');
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: alternatesFor(await getLocale(), '/contact'),
  };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const topic = (await searchParams).topic;
  return <ContactForm initialTopic={typeof topic === 'string' ? topic : undefined} />;
}

/**
 * Contact (PRD §4): a form anyone can send, without an account. Messages go
 * to the staff inbox (admin → Support → Website messages); safeguarding ones
 * only to safeguarding staff. Signed-in users are pointed to support tickets.
 */
export default async function ContactPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('site.contact');
  return (
    <>
      <PageIntro id="contact-title" eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')} />
      <div className="page-container grid gap-xl pb-2xl lg:grid-cols-[2fr_1fr]">
        <div className="relative">
          <Suspense fallback={<Skeleton className="block h-[32rem] rounded-xl" />}>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
        <aside className="space-y-lg">
          <div className="space-y-sm rounded-xl border border-rule bg-paper-raised p-lg">
            <h2 className="headline text-h3">{t('signedInTitle')}</h2>
            <p className="text-body-sm text-ink-2">{t('signedInBody')}</p>
            <ButtonLink href="/app/support/new" variant="outline">
              {t('signedInCta')}
            </ButtonLink>
          </div>
          <Suspense fallback={null}>
            <CmsSlot slug={SITE_SLOTS.contact}>
              {(page, body) => (
                <div className="space-y-sm rounded-xl border border-rule p-lg">
                  <h2 className="headline text-h3" dir="auto">
                    {page.title}
                  </h2>
                  {body}
                </div>
              )}
            </CmsSlot>
          </Suspense>
        </aside>
      </div>
    </>
  );
}
