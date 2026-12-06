'use client';

import { BadgeCheckIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, type FormEvent } from 'react';
import { updateApplicationAction } from '@/app/[locale]/app/application/actions';
import { describedBy, Field } from '@/components/onboarding/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { GENDERS, type Gender } from '@/lib/api/types';
import { COMMON_COUNTRIES, COUNTRY_CODES } from '@/lib/countries';
import { cnicComplete } from '@/lib/format';
import { CnicInput } from './cnic-input';
import { StepFooter, StepFrame, useStepAction, useWizard } from './wizard-context';

type Draft = {
  displayName: string;
  gender: Gender;
  dateOfBirth: string;
  city: string;
  country: string;
  cnic: string;
};
type Errors = Partial<Record<keyof Draft, string>>;

/** Step 1: who the applicant is. The CNIC is stored encrypted; only its last 4 digits come back. */
export function ProfileStep() {
  const t = useTranslations('application.profile');
  const tEnums = useTranslations('enums');
  const locale = useLocale();
  const { app, goNext, phoneVerified } = useWizard();
  const { pending, error, run } = useStepAction();
  const [draft, setDraft] = useState<Draft>({
    displayName: app.displayName,
    gender: app.gender,
    dateOfBirth: app.dateOfBirth ?? '',
    city: app.city ?? '',
    country: app.country ?? 'PK',
    cnic: '',
  });
  const [errors, setErrors] = useState<Errors>({});

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const collator = new Intl.Collator(locale);
    const rest = COUNTRY_CODES.filter((code) => !COMMON_COUNTRIES.includes(code))
      .map((code) => ({ code, name: names.of(code) ?? code }))
      .sort((a, b) => collator.compare(a.name, b.name));
    const common = COMMON_COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code }));
    return { common, rest };
  }, [locale]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: Errors = {};
    if (draft.displayName.trim().length < 2) found.displayName = t('errorName');
    if (!draft.dateOfBirth) found.dateOfBirth = t('errorDateOfBirth');
    if (!draft.city.trim()) found.city = t('errorCity');
    if (draft.cnic ? !cnicComplete(draft.cnic) : app.cnicLast4 === null) {
      found.cnic = t('errorCnic');
    }
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`profile-${first}`)?.focus();
      return;
    }
    run(
      () =>
        updateApplicationAction({
          id: app.id,
          changes: {
            displayName: draft.displayName.trim(),
            gender: draft.gender,
            dateOfBirth: draft.dateOfBirth,
            city: draft.city.trim(),
            country: draft.country,
            ...(draft.cnic ? { cnic: draft.cnic } : {}),
          },
        }),
      () => {
        set('cnic', '');
        goNext();
      },
    );
  };

  const field = (key: keyof Draft, hint?: string) => ({
    id: `profile-${key}`,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': describedBy(`profile-${key}`, { error: errors[key], hint }),
  });

  const cnicHint = app.cnicLast4 ? t('cnicSaved', { last4: app.cnicLast4 }) : t('cnicHint');

  return (
    <form onSubmit={onSubmit} noValidate>
      <StepFrame
        title={t('title')}
        description={t('description')}
        footer={<StepFooter pending={pending} error={error} saves />}
      >
        <div className="grid gap-md sm:grid-cols-2">
          <Field
            id="profile-displayName"
            label={t('displayName')}
            hint={t('displayNameHint')}
            error={errors.displayName}
          >
            <Input
              {...field('displayName', t('displayNameHint'))}
              dir="auto"
              autoComplete="name"
              value={draft.displayName}
              onChange={(e) => set('displayName', e.target.value)}
            />
          </Field>
          <Field id="profile-gender" label={t('gender')} hint={t('genderHint')}>
            <NativeSelect
              {...field('gender', t('genderHint'))}
              value={draft.gender}
              onChange={(e) => set('gender', e.target.value as Gender)}
            >
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {tEnums(`gender.${gender}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="profile-dateOfBirth" label={t('dateOfBirth')} error={errors.dateOfBirth}>
            <Input
              {...field('dateOfBirth')}
              type="date"
              autoComplete="bday"
              value={draft.dateOfBirth}
              onChange={(e) => set('dateOfBirth', e.target.value)}
            />
          </Field>
          <Field id="profile-cnic" label={t('cnic')} hint={cnicHint} error={errors.cnic}>
            <CnicInput
              {...field('cnic', cnicHint)}
              value={draft.cnic}
              onValueChange={(value) => set('cnic', value)}
            />
          </Field>
          <Field id="profile-city" label={t('city')} error={errors.city}>
            <Input
              {...field('city')}
              dir="auto"
              autoComplete="address-level2"
              value={draft.city}
              onChange={(e) => set('city', e.target.value)}
            />
          </Field>
          <Field id="profile-country" label={t('country')}>
            <NativeSelect
              {...field('country')}
              autoComplete="country"
              value={draft.country}
              onChange={(e) => set('country', e.target.value)}
            >
              {countries.common.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
              <option disabled>──────────</option>
              {countries.rest.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-sm rounded-lg border border-rule bg-paper px-md py-sm text-body-sm">
          <span className="text-ink-3">{t('phone')}</span>
          <span dir="ltr" className="tabular font-medium text-ink-1">
            {app.phone ?? '—'}
          </span>
          {phoneVerified ? (
            <span className="inline-flex items-center gap-1 text-ok">
              <BadgeCheckIcon aria-hidden="true" className="size-4" />
              {t('phoneVerified')}
            </span>
          ) : (
            <span className="text-danger">{t('phoneNotVerified')}</span>
          )}
        </div>
      </StepFrame>
    </form>
  );
}
