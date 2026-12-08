import 'server-only';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Meter } from '@/components/admin-ops/charts';
import type { TeacherQualityScore } from '@/lib/api/ustad-lifecycle-shared';
import { RecomputeQualityButton } from './recompute-quality-button';

const INPUTS = [
  'attendance',
  'punctuality',
  'assessments',
  'reviews',
  'evaluations',
  'retention',
] as const;

/**
 * The stored Ustad quality score (PRD §21): a weighted mean of six inputs
 * minus verified complaints, over 90 days. For coaching and service quality;
 * it does not rank Ustads in the marketplace.
 */
export async function QualityScoreCard({
  teacherId,
  score,
  canRecompute,
}: {
  teacherId: string;
  score: TeacherQualityScore | null | undefined;
  canRecompute: boolean;
}) {
  const t = await getTranslations('reports.quality');
  const format = await getFormatter();
  const recompute = canRecompute ? (
    <RecomputeQualityButton teacherId={teacherId} label={t('recompute')} done={t('recomputed')} />
  ) : null;
  if (!score) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-sm rounded-xl border border-rule p-md">
        <p className="text-body-sm text-ink-3">{t('notYet')}</p>
        {recompute}
      </div>
    );
  }
  return (
    <section
      aria-labelledby="quality-score"
      className="rounded-xl border border-rule bg-paper p-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-sm">
        <div>
          <h3 id="quality-score" className="text-body-sm text-ink-3">
            {t('title')}
          </h3>
          <p className="headline tabular text-h2 text-ink-1">
            {score.value === null ? '—' : format.number(score.value)}
            {score.value !== null && <span className="text-body text-ink-3"> / 100</span>}
          </p>
          <p className="text-body-sm text-ink-3">
            {score.value === null
              ? t('tooFew', { count: score.sampleSize })
              : t('basis', {
                  days: score.windowDays,
                  count: score.sampleSize,
                  date: format.dateTime(new Date(score.computedAt), { dateStyle: 'medium' }),
                })}
          </p>
        </div>
        {recompute}
      </div>
      <ul className="mt-md grid gap-md sm:grid-cols-2 lg:grid-cols-3">
        {INPUTS.map((key) => {
          const value = score.inputs[key] ?? null;
          return (
            <li key={key}>
              <Meter
                label={t('weighted', {
                  input: t(`inputs.${key}`),
                  weight: score.weights[key] ?? 0,
                })}
                basisPoints={value === null ? null : value * 100}
                formatted={value === null ? t('notMeasured') : format.number(value)}
              />
            </li>
          );
        })}
      </ul>
      {score.penalty > 0 && (
        <p className="mt-sm text-body-sm font-medium text-danger">
          {t('penalty', { points: score.penalty })}
        </p>
      )}
      <p className="mt-sm max-w-[70ch] text-body-sm text-ink-3">{t('note')}</p>
    </section>
  );
}
