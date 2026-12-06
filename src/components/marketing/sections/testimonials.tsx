import { useTranslations } from 'next-intl';
import { Notice } from '@/components/ui/notice';

/** Placeholder until verified reviews exist (PRD §15: reviews only after completed classes). */
export function Testimonials() {
  const t = useTranslations('home.testimonials');
  return (
    <section aria-label={t('eyebrow')} className="page-container py-xl">
      <p className="mb-sm label-caps text-gold-ink">{t('eyebrow')}</p>
      <Notice title={t('title')}>
        <p>{t('body')}</p>
      </Notice>
    </section>
  );
}
