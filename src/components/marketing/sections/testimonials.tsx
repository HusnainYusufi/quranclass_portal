import { getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import { Notice } from '@/components/ui/notice';
import { listTestimonials, type Testimonial } from '@/lib/api/public-content';
import { SectionHeading } from './section-heading';

/**
 * Published testimonials from the CMS (PRD §4), quoted as staff entered them
 * with consent. Until one is published, an honest note (PRD §15: reviews only
 * after completed classes), never sample quotes.
 */
export async function Testimonials() {
  const t = await getTranslations('home.testimonials');
  const site = await getTranslations('site.testimonials');
  const locale = (await getLocale()) === 'ur' ? 'ur' : 'en';
  let items: Testimonial[];
  try {
    items = await listTestimonials(locale);
  } catch {
    await connection();
    items = [];
  }

  if (items.length === 0) {
    return (
      <section aria-label={t('eyebrow')} className="page-container py-xl">
        <p className="mb-sm label-caps text-gold-ink">{t('eyebrow')}</p>
        <Notice title={t('title')}>
          <p>{t('body')}</p>
        </Notice>
      </section>
    );
  }

  return (
    <section aria-labelledby="testimonials-title" className="page-container py-2xl">
      <SectionHeading
        id="testimonials-title"
        eyebrow={t('eyebrow')}
        title={site('title')}
        body={site('body')}
      />
      <ul className="mt-xl columns-1 gap-md md:columns-2 lg:columns-3">
        {[...items]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => (
            <li key={item.id} data-reveal className="mb-md break-inside-avoid">
              <figure className="space-y-md rounded-xl border border-rule bg-paper-raised p-lg">
                <blockquote className="text-body-lg text-ink-1" dir="auto">
                  <p>{item.quote}</p>
                </blockquote>
                <figcaption className="border-t border-rule pt-sm text-body-sm">
                  <span className="block font-medium text-ink-1" dir="auto">
                    {item.authorName}
                  </span>
                  {item.authorRole && (
                    <span className="block text-ink-3" dir="auto">
                      {item.authorRole}
                    </span>
                  )}
                </figcaption>
              </figure>
            </li>
          ))}
      </ul>
    </section>
  );
}
