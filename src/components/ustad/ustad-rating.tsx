import { StarIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { TeacherCard } from '@/lib/api/types';

export function UstadRating({ rating }: { rating: TeacherCard['rating'] }) {
  const t = useTranslations('ustad');
  const format = useFormatter();
  if (rating.average === null || rating.count === 0) {
    return <span className="text-body-sm text-ink-3">{t('ratingNew')}</span>;
  }
  const average = format.number(rating.average, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  });
  return (
    <span className="inline-flex items-center gap-1 tabular text-body-sm text-ink-2">
      <StarIcon aria-hidden="true" className="size-3.5 fill-gold text-gold" />
      <span aria-hidden="true">{t('rating', { average, count: rating.count })}</span>
      {/* A plain span may not carry aria-label, so the spoken form is hidden text. */}
      <span className="sr-only">{t('ratingLabel', { average, count: rating.count })}</span>
    </span>
  );
}
