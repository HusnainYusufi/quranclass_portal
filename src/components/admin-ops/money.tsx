import { useFormatter } from 'next-intl';
import { cn } from '@/lib/utils';

/** Formats integer minor units (paisa) as currency, e.g. 150000 → Rs 1,500. */
export function useMoney(): (minor: number, currency?: string) => string {
  const format = useFormatter();
  return (minor, currency = 'PKR') =>
    format.number(minor / 100, {
      style: 'currency',
      currency,
      maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
    });
}

/** An amount in tabular figures, left-to-right even inside Urdu text. */
export function Money({
  minor,
  currency = 'PKR',
  className,
}: {
  minor: number;
  currency?: string;
  className?: string;
}) {
  const money = useMoney();
  return (
    <span dir="ltr" className={cn('tabular whitespace-nowrap', className)}>
      {money(minor, currency)}
    </span>
  );
}
