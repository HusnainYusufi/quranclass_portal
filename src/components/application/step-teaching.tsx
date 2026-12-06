'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState, type FormEvent } from 'react';
import { updateApplicationAction } from '@/app/[locale]/app/application/actions';
import { describedBy, Field } from '@/components/onboarding/field';
import { TEACHING_LANGUAGES } from '@/components/ustad/language-list';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { AGE_GROUPS, SPECIALIZATIONS, type AgeGroup, type Specialization } from '@/lib/api/types';
import { toMajorInput, toMinor } from '@/lib/format';
import { ChoiceChips } from './choice-chips';
import { StepFooter, StepFrame, useStepAction, useWizard } from './wizard-context';

const HEADLINE_MAX = 160;
const BIO_MAX = 4000;

type Draft = {
  specializations: Specialization[];
  languages: string[];
  ageGroups: AgeGroup[];
  yearsExperience: string;
  institute: string;
  headline: string;
  bio: string;
  experienceSummary: string;
  availabilityNote: string;
  timezone: string;
  hourlyFee: string;
  monthlyFee: string;
};
type Errors = Partial<Record<keyof Draft | 'fee', string>>;

const orNull = (value: string) => value.trim() || null;

/** Step 2: what and how the applicant teaches, and the fee they expect. */
export function TeachingStep() {
  const t = useTranslations('application.teaching');
  const tEnums = useTranslations('enums');
  const tLanguage = useTranslations('languages');
  const { app, goNext } = useWizard();
  const { pending, error, run } = useStepAction();
  const [draft, setDraft] = useState<Draft>({
    specializations: app.specializations,
    languages: app.languages,
    ageGroups: app.ageGroups,
    yearsExperience: String(app.yearsExperience),
    institute: app.institute ?? '',
    headline: app.headline ?? '',
    bio: app.bio ?? '',
    experienceSummary: app.experienceSummary ?? '',
    availabilityNote: app.availabilityNote ?? '',
    timezone: app.timezone,
    hourlyFee: toMajorInput(app.expectedHourlyFeeMinor),
    monthlyFee: toMajorInput(app.expectedMonthlyFeeMinor),
  });
  const [errors, setErrors] = useState<Errors>({});

  const timezones = useMemo(() => {
    const zones = Intl.supportedValuesOf('timeZone');
    return zones.includes(draft.timezone) ? zones : [draft.timezone, ...zones];
  }, [draft.timezone]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({
      ...current,
      [key]: undefined,
      ...(key === 'hourlyFee' || key === 'monthlyFee' ? { fee: undefined } : {}),
    }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: Errors = {};
    const years = Number(draft.yearsExperience);
    const hourly = toMinor(draft.hourlyFee);
    const monthly = toMinor(draft.monthlyFee);
    if (draft.specializations.length === 0) found.specializations = t('errorSpecializations');
    if (draft.languages.length === 0) found.languages = t('errorLanguages');
    if (draft.ageGroups.length === 0) found.ageGroups = t('errorAgeGroups');
    if (!Number.isInteger(years) || years < 0 || years > 80)
      found.yearsExperience = t('errorYears');
    if (!draft.bio.trim()) found.bio = t('errorBio');
    if (Number.isNaN(hourly) || Number.isNaN(monthly)) found.fee = t('errorFeeNumber');
    else if (hourly === null && monthly === null) found.fee = t('errorFee');
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document
        .getElementById(first === 'fee' ? 'teaching-hourlyFee' : `teaching-${first}`)
        ?.focus();
      return;
    }
    run(
      () =>
        updateApplicationAction({
          id: app.id,
          changes: {
            specializations: draft.specializations,
            languages: draft.languages,
            ageGroups: draft.ageGroups,
            yearsExperience: years,
            institute: orNull(draft.institute),
            headline: orNull(draft.headline),
            bio: orNull(draft.bio),
            experienceSummary: orNull(draft.experienceSummary),
            availabilityNote: orNull(draft.availabilityNote),
            timezone: draft.timezone,
            expectedHourlyFeeMinor: hourly,
            expectedMonthlyFeeMinor: monthly,
          },
        }),
      goNext,
    );
  };

  const aria = (key: keyof Errors, hint?: string) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': describedBy(`teaching-${key}`, { error: errors[key], hint }),
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <StepFrame
        title={t('title')}
        description={t('description')}
        footer={<StepFooter pending={pending} error={error} saves />}
      >
        <ChoiceChips
          name="teaching-specializations"
          legend={t('specializations')}
          options={SPECIALIZATIONS}
          value={draft.specializations}
          label={(value) => tEnums(`specialization.${value}`)}
          onChange={(value) => set('specializations', value)}
          error={errors.specializations}
        />
        <ChoiceChips
          name="teaching-languages"
          legend={t('languages')}
          options={TEACHING_LANGUAGES}
          value={draft.languages as (typeof TEACHING_LANGUAGES)[number][]}
          label={(value) => tLanguage(value)}
          onChange={(value) => set('languages', value)}
          error={errors.languages}
        />
        <ChoiceChips
          name="teaching-ageGroups"
          legend={t('ageGroups')}
          options={AGE_GROUPS}
          value={draft.ageGroups}
          label={(value) => tEnums(`ageGroup.${value}`)}
          onChange={(value) => set('ageGroups', value)}
          error={errors.ageGroups}
        />
        <div className="grid gap-md sm:grid-cols-2">
          <Field id="teaching-yearsExperience" label={t('years')} error={errors.yearsExperience}>
            <Input
              id="teaching-yearsExperience"
              type="number"
              inputMode="numeric"
              min={0}
              max={80}
              value={draft.yearsExperience}
              onChange={(e) => set('yearsExperience', e.target.value)}
              {...aria('yearsExperience')}
            />
          </Field>
          <Field id="teaching-institute" label={t('institute')} hint={t('instituteHint')}>
            <Input
              id="teaching-institute"
              dir="auto"
              value={draft.institute}
              maxLength={200}
              onChange={(e) => set('institute', e.target.value)}
              {...aria('institute', t('instituteHint'))}
            />
          </Field>
        </div>
        <Field
          id="teaching-headline"
          label={t('headline')}
          hint={t('headlineHint', { count: HEADLINE_MAX - draft.headline.length })}
        >
          <Input
            id="teaching-headline"
            dir="auto"
            value={draft.headline}
            maxLength={HEADLINE_MAX}
            onChange={(e) => set('headline', e.target.value)}
            {...aria('headline', 'hint')}
          />
        </Field>
        <Field
          id="teaching-bio"
          label={t('bio')}
          hint={t('bioHint', { count: BIO_MAX - draft.bio.length })}
          error={errors.bio}
        >
          <Textarea
            id="teaching-bio"
            dir="auto"
            rows={6}
            value={draft.bio}
            maxLength={BIO_MAX}
            onChange={(e) => set('bio', e.target.value)}
            {...aria('bio', 'hint')}
          />
        </Field>
        <Field id="teaching-experienceSummary" label={t('experience')} hint={t('experienceHint')}>
          <Textarea
            id="teaching-experienceSummary"
            dir="auto"
            rows={4}
            value={draft.experienceSummary}
            maxLength={4000}
            onChange={(e) => set('experienceSummary', e.target.value)}
            {...aria('experienceSummary', 'hint')}
          />
        </Field>
        <fieldset className="space-y-sm rounded-xl border border-rule p-md">
          <legend className="px-xs text-body-sm font-medium text-ink-2">{t('feeLegend')}</legend>
          <p id="teaching-fee-hint" className="text-body-sm text-ink-3">
            {t('feeHint')}
          </p>
          <div className="grid gap-md sm:grid-cols-2">
            <Field id="teaching-hourlyFee" label={t('hourlyFee')}>
              <FeeInput
                id="teaching-hourlyFee"
                value={draft.hourlyFee}
                onChange={(value) => set('hourlyFee', value)}
                invalid={Boolean(errors.fee)}
              />
            </Field>
            <Field id="teaching-monthlyFee" label={t('monthlyFee')}>
              <FeeInput
                id="teaching-monthlyFee"
                value={draft.monthlyFee}
                onChange={(value) => set('monthlyFee', value)}
                invalid={Boolean(errors.fee)}
              />
            </Field>
          </div>
          {errors.fee && (
            <p id="teaching-fee-error" className="text-body-sm text-danger">
              {errors.fee}
            </p>
          )}
        </fieldset>
        <div className="grid gap-md sm:grid-cols-2">
          <Field id="teaching-timezone" label={t('timezone')}>
            <NativeSelect
              id="teaching-timezone"
              value={draft.timezone}
              onChange={(e) => set('timezone', e.target.value)}
            >
              {timezones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field
            id="teaching-availabilityNote"
            label={t('availability')}
            hint={t('availabilityHint')}
          >
            <Input
              id="teaching-availabilityNote"
              dir="auto"
              value={draft.availabilityNote}
              maxLength={1000}
              onChange={(e) => set('availabilityNote', e.target.value)}
              {...aria('availabilityNote', t('availabilityHint'))}
            />
          </Field>
        </div>
      </StepFrame>
    </form>
  );
}

function FeeInput({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}) {
  return (
    <div dir="ltr" className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-body-sm text-ink-3"
      >
        PKR
      </span>
      <Input
        id={id}
        inputMode="decimal"
        className="ps-12 tabular"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? 'teaching-fee-hint teaching-fee-error' : 'teaching-fee-hint'}
      />
    </div>
  );
}
