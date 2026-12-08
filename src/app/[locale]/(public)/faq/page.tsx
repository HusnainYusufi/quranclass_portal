import { ChevronDownIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Markdown } from '@/components/learner/markdown';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listFaqs, type Faq } from '@/lib/api/cms';
import { alternatesFor } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.questions');
  return {
    title: t('metaTitle'),
    description: t('intro'),
    alternates: alternatesFor(await getLocale(), '/faq'),
  };
}

async function Questions() {
  const t = await getTranslations('learner.questions');
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  let faqs: Faq[];
  try {
    faqs = (await listFaqs(locale)).filter((faq) => faq.published);
  } catch {
    return (
      <Notice tone="problem" title={t('errorTitle')}>
        <p>{t('errorBody')}</p>
      </Notice>
    );
  }
  if (faqs.length === 0) {
    return (
      <Notice title={t('emptyTitle')}>
        <p>{t('emptyBody')}</p>
      </Notice>
    );
  }
  const groups = new Map<string, Faq[]>();
  for (const faq of [...faqs].sort((a, b) => a.sortOrder - b.sortOrder)) {
    groups.set(faq.category, [...(groups.get(faq.category) ?? []), faq]);
  }
  return (
    <div className="space-y-xl">
      {[...groups.entries()].map(([category, list]) => (
        <section key={category} className="space-y-sm">
          <h2 className="headline text-h3" dir="auto">
            {category}
          </h2>
          <ul className="divide-y divide-rule rounded-xl border border-rule bg-paper-raised">
            {list.map((faq) => (
              <li key={faq.id}>
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-md p-md text-body font-medium text-ink-1 [&::-webkit-details-marker]:hidden">
                    <span dir="auto">{faq.question}</span>
                    <ChevronDownIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ink-3 transition-transform duration-[250ms] group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <div className="px-md pb-md">
                    <Markdown source={faq.answer} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default async function FaqPage() {
  const t = await getTranslations('learner.questions');
  return (
    <div className="page-container max-w-3xl py-2xl">
      <header className="mb-xl space-y-sm">
        <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
        <h1 className="headline text-h1">{t('title')}</h1>
        <p className="text-body-lg text-ink-2">{t('intro')}</p>
      </header>
      <Suspense fallback={<Skeleton className="block h-96 rounded-xl" />}>
        <Questions />
      </Suspense>
      <aside className="mt-2xl flex flex-wrap items-center justify-between gap-md rounded-xl border border-rule bg-paper-raised p-md">
        <p className="text-body text-ink-1">{t('stillTitle')}</p>
        <ButtonLink href="/app/support/new" variant="outline">
          {t('contact')}
        </ButtonLink>
      </aside>
    </div>
  );
}
