import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Link } from '@/i18n/navigation';
import { GENDERS, SPECIALIZATIONS, TEACHER_RANKS, type TeacherFilters } from '@/lib/api/types';
import {
  CATALOG_SORTS,
  DAY_PARTS,
  DEFAULT_TIME_ZONE,
  EXPERIENCE_FLOORS,
  MONTHLY_FEE_CEILINGS,
  RATING_FLOORS,
  WEEKDAYS,
} from '@/lib/teacher-search-shared';
import { TEACHING_LANGUAGES } from './language-list';
import { TimeZoneField } from './time-zone-field';

interface UstadFiltersProps {
  filters: TeacherFilters;
  feeFloors: readonly number[];
  feeCeilings: readonly number[];
  /** Rating filter and sort appear only while reviews are switched on. */
  reviewsEnabled: boolean;
  /** The free-trial filter appears only while trial classes are switched on. */
  trialEnabled: boolean;
  /** Prefix for element ids, so the form can render twice (mobile and desktop). */
  idPrefix: string;
}

const fieldLabel = 'mb-1.5 block text-body-sm font-medium text-ink-2';
const legendClass = 'mb-1.5 text-body-sm font-medium text-ink-2';
/** A checkbox drawn as a chip; the native control stays for keyboard and screen readers. */
const chip =
  'relative flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-rule bg-paper px-2 text-body-sm text-ink-2 transition-colors has-[:checked]:border-green has-[:checked]:bg-green has-[:checked]:text-on-green has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-green';

/**
 * Catalog filters as a plain GET form: it works without JavaScript, and the
 * URL is the state, so a filtered list can be shared or bookmarked.
 */
export function UstadFilters({
  filters,
  feeFloors,
  feeCeilings,
  reviewsEnabled,
  trialEnabled,
  idPrefix,
}: UstadFiltersProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const t = useTranslations();
  const format = useFormatter();
  const fee = (minor: number) =>
    format.number(minor / 100, { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });
  // 1 January 2024 was a Monday: full weekday names for assistive technology.
  const weekdayName = (index: number) =>
    format.dateTime(new Date(Date.UTC(2024, 0, 1 + index)), { weekday: 'long', timeZone: 'UTC' });
  const sorts = CATALOG_SORTS.filter((sort) => reviewsEnabled || sort !== 'rating');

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
      <div>
        <label htmlFor={id('sort')} className={fieldLabel}>
          {t('site.filters.sort')}
        </label>
        <NativeSelect id={id('sort')} name="sort" defaultValue={filters.sort ?? 'recommended'}>
          {sorts.map((sort) => (
            <option key={sort} value={sort}>
              {t(`site.filters.sorts.${sort}`)}
            </option>
          ))}
        </NativeSelect>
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
          <label htmlFor={id('experience')} className={fieldLabel}>
            {t('site.filters.experience')}
          </label>
          <NativeSelect
            id={id('experience')}
            name="minExp"
            defaultValue={filters.minExperience ? String(filters.minExperience) : ''}
          >
            <option value="">{t('site.filters.anyExperience')}</option>
            {EXPERIENCE_FLOORS.map((years) => (
              <option key={years} value={years}>
                {t('site.filters.years', { count: years })}
              </option>
            ))}
          </NativeSelect>
        </div>
        {reviewsEnabled && (
          <div>
            <label htmlFor={id('rating')} className={fieldLabel}>
              {t('site.filters.rating')}
            </label>
            <NativeSelect
              id={id('rating')}
              name="rating"
              defaultValue={filters.minRating ? String(filters.minRating) : ''}
            >
              <option value="">{t('site.filters.anyRating')}</option>
              {RATING_FLOORS.map((rating) => (
                <option key={rating} value={rating}>
                  {t('site.filters.ratingAtLeast', {
                    rating: format.number(rating, { minimumFractionDigits: 1 }),
                  })}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>

      <fieldset>
        <legend className={legendClass}>{t('ustads.filters.maxFee')}</legend>
        <div className="grid grid-cols-2 gap-sm">
          <div>
            <label htmlFor={id('min-fee')} className="mb-1 block text-body-sm text-ink-3">
              {t('site.filters.feeFrom')}
            </label>
            <NativeSelect
              id={id('min-fee')}
              name="minFee"
              defaultValue={filters.minHourlyFeeMinor ? String(filters.minHourlyFeeMinor) : ''}
            >
              <option value="">{t('ustads.filters.anyFee')}</option>
              {feeFloors.map((minor) => (
                <option key={minor} value={minor}>
                  {t('site.filters.feeFromOption', { amount: fee(minor) })}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label htmlFor={id('fee')} className="mb-1 block text-body-sm text-ink-3">
              {t('site.filters.feeTo')}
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
      </fieldset>
      <div>
        <label htmlFor={id('monthly')} className={fieldLabel}>
          {t('site.filters.monthlyFee')}
        </label>
        <NativeSelect
          id={id('monthly')}
          name="maxMonthly"
          defaultValue={filters.maxMonthlyFeeMinor ? String(filters.maxMonthlyFeeMinor) : ''}
        >
          <option value="">{t('site.filters.anyMonthlyFee')}</option>
          {MONTHLY_FEE_CEILINGS.map((minor) => (
            <option key={minor} value={minor}>
              {t('ustads.filters.upTo', { amount: fee(minor) })}
            </option>
          ))}
        </NativeSelect>
      </div>

      <fieldset aria-describedby={id('days-hint')}>
        <legend className={legendClass}>{t('site.filters.days')}</legend>
        <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 lg:grid-cols-4">
          {WEEKDAYS.map((day, index) => (
            <li key={day}>
              <label className={chip}>
                <input
                  type="checkbox"
                  name="days"
                  value={day}
                  defaultChecked={filters.days?.includes(day)}
                  aria-label={weekdayName(index)}
                  className="absolute inset-0 cursor-pointer appearance-none rounded-md"
                />
                <span aria-hidden="true">{t(`site.filters.weekdays.${day}`)}</span>
              </label>
            </li>
          ))}
        </ul>
        <p id={id('days-hint')} className="mt-1 text-body-sm text-ink-3">
          {t('site.filters.daysHint')}
        </p>
      </fieldset>
      <fieldset>
        <legend className={legendClass}>{t('site.filters.times')}</legend>
        <ul className="space-y-1">
          {DAY_PARTS.map((part) => (
            <li key={part}>
              <label className="flex min-h-11 cursor-pointer items-center gap-sm text-body-sm text-ink-1">
                <input
                  type="checkbox"
                  name="times"
                  value={part}
                  defaultChecked={filters.times?.includes(part)}
                  className="size-4 accent-[var(--green)]"
                />
                <span className="tabular">{t(`site.filters.parts.${part}`)}</span>
              </label>
            </li>
          ))}
        </ul>
        <TimeZoneField
          value={filters.tz ?? DEFAULT_TIME_ZONE}
          explicit={Boolean(filters.tz)}
          note={t.raw('site.filters.timeZoneNote') as string}
        />
      </fieldset>

      {trialEnabled && (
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
      )}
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
