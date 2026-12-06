import type { Metadata } from 'next';
import { QuoteIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CmsNav, LocaleTag } from '@/components/admin-trust/cms/cms-nav';
import { DeleteItem, TestimonialDialog } from '@/components/admin-trust/cms/item-dialogs';
import { TrustIntl } from '@/components/admin-trust/intl';
import { pick, type SearchParams } from '@/components/admin-trust/listing';
import { TonePill } from '@/components/admin-trust/tone-pill';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { CMS_LOCALES, listTestimonials } from '@/lib/api/admin-cms';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.cms');
  return { title: t('testimonialsTitle') };
}

/** Testimonials from real people who agreed to be quoted. Nothing is seeded. */
async function Testimonials({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('cms.manage')) return <Forbidden title={tAdmin('cms')} />;
  const t = await getTranslations('adminTrust.cms');
  const locale = pick((await searchParams).locale, CMS_LOCALES);
  const items = (await listTestimonials(locale)).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <TrustIntl sections={['cms']}>
      <PageHeader
        eyebrow={tAdmin('cms')}
        title={t('testimonialsTitle')}
        actions={<TestimonialDialog defaultLocale={locale} />}
      />
      <CmsNav tab="testimonials" locale={locale} />
      <p className="mb-md max-w-[64ch] text-body-sm text-ink-3">{t('testimonialsPolicy')}</p>
      {items.length === 0 ? (
        <Notice title={t('noTestimonialsTitle')}>
          <p>{t('noTestimonialsBody')}</p>
        </Notice>
      ) : (
        <ul className="grid gap-md md:grid-cols-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-sm rounded-xl border border-rule bg-paper-raised p-md"
            >
              <div className="flex items-center justify-between gap-sm">
                <span className="flex items-center gap-sm">
                  <LocaleTag locale={item.locale} />
                  {item.published ? (
                    <TonePill tone="good">{t('live')}</TonePill>
                  ) : (
                    <TonePill tone="muted">{t('hidden')}</TonePill>
                  )}
                </span>
                <span className="tabular text-label text-ink-3">#{item.sortOrder}</span>
              </div>
              <blockquote
                dir={item.locale === 'ur' ? 'rtl' : 'ltr'}
                className="flex flex-1 gap-sm text-body text-ink-1"
              >
                <QuoteIcon
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-gold rtl:-scale-x-100"
                />
                <p>{item.quote}</p>
              </blockquote>
              <p dir="auto" className="text-body-sm text-ink-2">
                <span className="font-medium text-ink-1">{item.authorName}</span>
                {item.authorRole && <span className="text-ink-3"> · {item.authorRole}</span>}
              </p>
              <div className="flex justify-end gap-xs border-t border-rule pt-sm">
                <TestimonialDialog testimonial={item} />
                <DeleteItem kind="testimonial" id={item.id} label={item.authorName} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </TrustIntl>
  );
}

export default function TestimonialsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <Testimonials searchParams={searchParams} />
    </Suspense>
  );
}
