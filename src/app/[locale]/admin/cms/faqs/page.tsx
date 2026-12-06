import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CmsNav, LocaleTag } from '@/components/admin-trust/cms/cms-nav';
import { DeleteItem, FaqDialog } from '@/components/admin-trust/cms/item-dialogs';
import { TrustIntl } from '@/components/admin-trust/intl';
import { pick, type SearchParams } from '@/components/admin-trust/listing';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { CMS_LOCALES, listFaqs, type Faq } from '@/lib/api/admin-cms';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.cms');
  return { title: t('faqsTitle') };
}

/** FAQs grouped by category, in display order. */
async function Faqs({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('cms.manage')) return <Forbidden title={tAdmin('cms')} />;
  const t = await getTranslations('adminTrust.cms');
  const locale = pick((await searchParams).locale, CMS_LOCALES);
  const faqs = await listFaqs(locale);
  const groups = new Map<string, Faq[]>();
  for (const faq of [...faqs].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const key = `${faq.locale}:${faq.category}`;
    groups.set(key, [...(groups.get(key) ?? []), faq]);
  }

  return (
    <TrustIntl sections={['cms']}>
      <PageHeader
        eyebrow={tAdmin('cms')}
        title={t('faqsTitle')}
        actions={<FaqDialog defaultLocale={locale} />}
      />
      <CmsNav tab="faqs" locale={locale} />
      {faqs.length === 0 ? (
        <Notice title={t('noFaqsTitle')}>
          <p>{t('noFaqsBody')}</p>
        </Notice>
      ) : (
        <div className="space-y-lg">
          {[...groups.entries()].map(([key, items]) => {
            const first = items[0]!;
            return (
              <section key={key} aria-labelledby={`group-${key}`}>
                <h2
                  id={`group-${key}`}
                  className="mb-sm flex items-center gap-sm text-body font-medium text-ink-1"
                >
                  <LocaleTag locale={first.locale} />
                  <span dir="auto">{first.category}</span>
                  <span className="tabular text-body-sm font-normal text-ink-3">
                    {items.length}
                  </span>
                </h2>
                <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
                  {items.map((faq) => (
                    <li
                      key={faq.id}
                      className="flex flex-wrap items-start justify-between gap-sm p-md"
                    >
                      <div
                        className="min-w-0 flex-1 space-y-1"
                        dir={faq.locale === 'ur' ? 'rtl' : 'ltr'}
                      >
                        <p className="font-medium text-ink-1">{faq.question}</p>
                        <p className="line-clamp-2 text-body-sm text-ink-2">{faq.answer}</p>
                      </div>
                      <div className="flex items-center gap-xs">
                        {!faq.published && <TonePill tone="muted">{t('hidden')}</TonePill>}
                        <span className="tabular text-label text-ink-3" title={t('sortOrder')}>
                          #{faq.sortOrder}
                        </span>
                        <FaqDialog faq={faq} />
                        <DeleteItem kind="faq" id={faq.id} label={faq.question} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </TrustIntl>
  );
}

export default function FaqsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      }
    >
      <Faqs searchParams={searchParams} />
    </Suspense>
  );
}
