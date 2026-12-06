import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { JuzFill } from './compute';

/**
 * Thirty tiles, one per juz, filled from the bottom by how much is memorized.
 * A list underneath for screen readers says the same in words.
 */
export function JuzGrid({ fills }: { fills: JuzFill[] }) {
  const t = useTranslations('learner.progress');
  const format = useFormatter();
  const pct = (fraction: number) => format.number(fraction, { style: 'percent' });
  return (
    <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-10" aria-label={t('juzGrid')}>
      {fills.map((fill) => {
        const done = fill.fraction >= 0.999;
        return (
          <li
            key={fill.juz}
            className={cn(
              'relative isolate flex aspect-square flex-col items-center justify-center overflow-hidden rounded-md border text-center',
              done ? 'border-green bg-green text-on-green' : 'border-rule bg-paper',
            )}
          >
            {!done && fill.fraction > 0 && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 -z-10 bg-green-tint"
                style={{ height: `${Math.max(6, fill.fraction * 100)}%` }}
              />
            )}
            <span aria-hidden="true" className="tabular text-body-sm font-medium">
              {format.number(fill.juz)}
            </span>
            <span
              aria-hidden="true"
              className={cn('tabular text-[0.625rem]', done ? 'text-on-green/80' : 'text-ink-3')}
            >
              {fill.memorized > 0 ? pct(fill.fraction) : ''}
            </span>
            <span className="sr-only">
              {t('juzCell', { juz: fill.juz, percent: pct(fill.fraction) })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
