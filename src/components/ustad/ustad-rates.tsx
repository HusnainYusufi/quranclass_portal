import { useFormatter, useTranslations } from 'next-intl';
import type { TeacherRates } from '@/lib/api/types';
import { cn } from '@/lib/utils';

/** Approved rates, from minor units. */
export function UstadRates({ rates, className }: { rates: TeacherRates; className?: string }) {
  const t = useTranslations('ustad');
  const format = useFormatter();
  const money = (minor: number) =>
    format.number(minor / 100, {
      style: 'currency',
      currency: rates.currency,
      maximumFractionDigits: 0,
    });

  if (rates.hourlyMinor === null && rates.monthlyMinor === null) {
    return <p className={cn('text-body-sm text-ink-3', className)}>{t('ratesOnRequest')}</p>;
  }
  return (
    <dl className={cn('space-y-0.5 tabular', className)}>
      {rates.hourlyMinor !== null && (
        <div>
          <dt className="sr-only">{t('rates')}</dt>
          <dd className="text-body font-medium text-ink-1">
            {t('perHour', { amount: money(rates.hourlyMinor) })}
          </dd>
        </div>
      )}
      {rates.monthlyMinor !== null && (
        <div>
          <dt className="sr-only">{t('rates')}</dt>
          <dd className="text-body-sm text-ink-3">
            {t('perMonth', { amount: money(rates.monthlyMinor) })}
          </dd>
        </div>
      )}
    </dl>
  );
}
