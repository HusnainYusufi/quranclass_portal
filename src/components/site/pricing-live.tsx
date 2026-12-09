import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { connection } from 'next/server';
import type { PackageView } from '@/lib/api/bookings';
import { getRateRange, listPublicPackages, type RateRange } from '@/lib/api/public-content';

type Formatter = Awaited<ReturnType<typeof getFormatter>>;

function money(format: Formatter, minor: number, currency: string): string {
  return format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
}

/**
 * The live range of approved hourly rates, from the marketplace itself.
 * Never an invented example price: with no rates yet it says where to look.
 */
export async function RateRangeLine({ className }: { className?: string }) {
  const t = await getTranslations('site.pricing');
  const format = await getFormatter();
  let range: RateRange | null;
  try {
    range = await getRateRange();
  } catch {
    await connection();
    range = null;
  }
  if (!range) return <p className={className}>{t('noRates')}</p>;
  const min = money(format, range.minHourlyMinor, range.currency);
  const max = money(format, range.maxHourlyMinor, range.currency);
  return (
    <p className={className}>
      {range.minHourlyMinor === range.maxHourlyMinor
        ? t('from', { min })
        : t('range', { min, max })}
    </p>
  );
}

function typeLabel(
  t: Awaited<ReturnType<typeof getTranslations<'site.pricing'>>>,
  type: PackageView['type'],
): string {
  switch (type) {
    case 'HOURLY':
      return t('hourlyType');
    case 'MONTHLY':
      return t('monthlyType');
    case 'TRIAL':
      return t('trialType');
    default:
      return t('customType');
  }
}

/** Active packages as staff set them up in the catalog (GET /packages). */
export async function PackageList({ trialEnabled }: { trialEnabled: boolean }) {
  const t = await getTranslations('site.pricing');
  const locale = await getLocale();
  let packages: PackageView[];
  try {
    packages = await listPublicPackages();
  } catch {
    await connection();
    packages = [];
  }
  const shown = packages.filter((pkg) => trialEnabled || pkg.type !== 'TRIAL');
  if (shown.length === 0) {
    return <p className="text-body text-ink-2">{t('packagesEmpty')}</p>;
  }
  return (
    <ul className="grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((pkg) => {
        const name = locale === 'ur' && pkg.nameUr ? pkg.nameUr : pkg.name;
        const description =
          locale === 'ur' && pkg.descriptionUr ? pkg.descriptionUr : pkg.description;
        return (
          <li key={pkg.id} data-reveal className="flex flex-col gap-sm bg-paper p-lg">
            <p className="label-caps text-gold-ink">{typeLabel(t, pkg.type)}</p>
            <h3 className="headline text-h3" dir="auto">
              {name}
            </h3>
            {description && (
              <p className="text-body-sm text-ink-2" dir="auto">
                {description}
              </p>
            )}
            <ul className="mt-auto space-y-1 border-t border-rule pt-sm text-body-sm text-ink-3">
              <li className="tabular">{t('duration', { minutes: pkg.durationMinutes })}</li>
              {pkg.type === 'MONTHLY' && pkg.sessionsPerWeek > 0 && (
                <li className="tabular">{t('perWeek', { count: pkg.sessionsPerWeek })}</li>
              )}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
