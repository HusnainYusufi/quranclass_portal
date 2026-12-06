import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Link } from '@/i18n/navigation';
import { GENDERS, SPECIALIZATIONS, TEACHER_RANKS, type TeacherFilters } from '@/lib/api/types';
import { TEACHING_LANGUAGES } from './language-list';

interface UstadFiltersProps {
  filters: TeacherFilters;
  feeCeilings: readonly number[];
  /** Prefix for element ids, so the form can render twice (mobile and desktop). */
  idPrefix: string;
}

const fieldLabel = 'mb-1.5 block text-body-sm font-medium text-ink-2';

/**
 * Catalog filters as a plain GET form: it works without JavaScript, and the
 * URL is the state, so a filtered list can be shared or bookmarked.
 */
export function UstadFilters({ filters, feeCeilings, idPrefix }: UstadFiltersProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const t = useTranslations();
  const format = useFormatter();
  const fee = (minor: number) =>
    format.number(minor / 100, { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });

  return (
    <form method="get" role="search" aria-label={t('ustads.filters.legend')} className="space-y-md">
      <div>
        <label htmlFor={id('q')} className={fieldLabel}>
          {t('ustads.filters.search')}
        </label>
        <Input
          id={id('q')}
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder={t('ustads.filters.searchPlaceholder')}
          maxLength={80}
          className="h-11"
        />
      </div>
      <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <label htmlFor={id('specialization')} className={fieldLabel}>
            {t('ustads.filters.specialization')}
          </label>
          <NativeSelect
            id={id('specialization')}
            name="specialization"
            defaultValue={filters.specialization ?? ''}
          >
            <option value="">{t('ustads.filters.anySpecialization')}</option>
            {SPECIALIZATIONS.map((s) => (
              <option key={s} value={s}>
                {t(`enums.specialization.${s}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor={id('gender')} className={fieldLabel}>
            {t('ustads.filters.gender')}
          </label>
          <NativeSelect id={id('gender')} name="gender" defaultValue={filters.gender ?? ''}>
            <option value="">{t('ustads.filters.anyGender')}</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {g === 'FEMALE' ? t('ustads.filters.female') : t('ustads.filters.male')}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor={id('language')} className={fieldLabel}>
            {t('ustads.filters.language')}
          </label>
          <NativeSelect id={id('language')} name="language" defaultValue={filters.language ?? ''}>
            <option value="">{t('ustads.filters.anyLanguage')}</option>
            {TEACHING_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {t(`languages.${code}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor={id('rank')} className={fieldLabel}>
            {t('ustads.filters.rank')}
          </label>
          <NativeSelect id={id('rank')} name="rank" defaultValue={filters.rank ?? ''}>
            <option value="">{t('ustads.filters.anyRank')}</option>
            {TEACHER_RANKS.map((rank) => (
              <option key={rank} value={rank}>
                {t(`enums.rank.${rank}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor={id('fee')} className={fieldLabel}>
            {t('ustads.filters.maxFee')}
          </label>
          <NativeSelect
            id={id('fee')}
            name="maxFee"
            defaultValue={filters.maxHourlyFeeMinor ? String(filters.maxHourlyFeeMinor) : ''}
          >
            <option value="">{t('ustads.filters.anyFee')}</option>
            {feeCeilings.map((minor) => (
              <option key={minor} value={minor}>
                {t('ustads.filters.upTo', { amount: fee(minor) })}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-sm text-body-sm text-ink-1">
        <input
          type="checkbox"
          name="trial"
          value="true"
          defaultChecked={filters.trial}
          className="size-4 accent-[var(--green)]"
        />
        {t('ustads.filters.trial')}
      </label>
      <div className="flex flex-wrap items-center gap-sm">
        <Button type="submit">{t('ustads.filters.apply')}</Button>
        <Link
          href="/ustads"
          className="rounded-sm px-2 py-2 text-body-sm text-ink-2 underline-offset-4 hover:underline"
        >
          {t('ustads.filters.clear')}
        </Link>
      </div>
    </form>
  );
}
