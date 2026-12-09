import 'server-only';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReviewDimensions } from '@/lib/api/reviews';

const KEYS = [
  'teachingQuality',
  'quranKnowledge',
  'communication',
  'punctuality',
  'professionalism',
] as const;

/** Translated labels for the five review sub-ratings, for client forms. */
export async function reviewDimensionLabels(): Promise<Record<(typeof KEYS)[number], string>> {
  const t = await getTranslations('reports.dimensions');
  return Object.fromEntries(KEYS.map((key) => [key, t(key)])) as Record<
    (typeof KEYS)[number],
    string
  >;
}

/** Sub-rating averages as label and value rows; nothing when none were rated. */
export async function DimensionAverages({
  dimensions,
  className,
}: {
  dimensions: ReviewDimensions | undefined;
  className?: string;
}) {
  if (!dimensions || KEYS.every((key) => dimensions[key] === null)) return null;
  const t = await getTranslations('reports.dimensions');
  const format = await getFormatter();
  return (
    <dl className={className ?? 'grid gap-x-md gap-y-1 text-body-sm sm:grid-cols-2'}>
      {KEYS.filter((key) => dimensions[key] !== null).map((key) => (
        <div key={key} className="flex items-baseline justify-between gap-sm">
          <dt className="text-ink-3">{t(key)}</dt>
          <dd className="tabular font-medium text-ink-1">
            {format.number(dimensions[key] as number, { maximumFractionDigits: 1 })}
            <span className="text-ink-4"> / 5</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
