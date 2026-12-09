'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { finishOnboarding } from '@/app/[locale]/(auth)/onboarding/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Link, useRouter } from '@/i18n/navigation';
import { isLocale } from '@/i18n/routing';
import {
  ACCOUNT_TYPES,
  GENDER_PREFERENCES,
  GENDERS,
  LEARNER_LEVELS,
  SPECIALIZATIONS,
  type AccountType,
  type Gender,
  type GenderPreference,
  type LearnerLevel,
  type OnboardingRequest,
  type Specialization,
  type UiLanguage,
} from '@/lib/api/types';
import { COMMON_COUNTRIES, COUNTRY_CODES } from '@/lib/countries';
import { cn } from '@/lib/utils';
import { describedBy, Field } from './field';
import { PhoneStep } from './phone-step';

const ADULT_AGE = 18;
const RELATIONS = ['MOTHER', 'FATHER', 'GUARDIAN', 'OTHER'] as const;

type Step = 'phone' | 'account' | 'profile' | 'learning' | 'consent';

interface Draft {
  accountType: AccountType | '';
  dateOfBirth: string;
  country: string;
  city: string;
  gender: Gender | '';
  preferredLanguage: UiLanguage;
  timezone: string;
  objective: Specialization | '';
  level: LearnerLevel | '';
  genderPreference: GenderPreference;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  guardianRelation: (typeof RELATIONS)[number] | '';
  acceptTerms: boolean;
  acceptPrivacy: boolean;
  acceptMonitoring: boolean;
}

type Errors = Partial<Record<keyof Draft | 'form', string>>;

/** Whole years since a YYYY-MM-DD date, or null if it is not a past date. */
function ageFrom(dateOfBirth: string): number | null {
  const born = new Date(`${dateOfBirth}T00:00:00`);
  const today = new Date();
  if (Number.isNaN(born.getTime()) || born > today) return null;
  let age = today.getFullYear() - born.getFullYear();
  const birthdayPassed =
    today.getMonth() > born.getMonth() ||
    (today.getMonth() === born.getMonth() && today.getDate() >= born.getDate());
  if (!birthdayPassed) age -= 1;
  return age <= 120 ? age : null;
}

interface OnboardingFlowProps {
  name: string | null;
  phoneVerified: boolean;
  phone: string | null;
  initialAccountType?: AccountType;
  /** Where to go after sign-up instead of the role home, for example a guardian link. */
  next?: string;
}

export function OnboardingFlow({
  name,
  phoneVerified,
  phone,
  initialAccountType,
  next,
}: OnboardingFlowProps) {
  const t = useTranslations('onboarding');
  const tEnums = useTranslations('enums');
  const locale = useLocale();
  const router = useRouter();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const [phoneDone, setPhoneDone] = useState(phoneVerified);
  const [errors, setErrors] = useState<Errors>({});
  const [draft, setDraft] = useState<Draft>({
    accountType: initialAccountType ?? '',
    dateOfBirth: '',
    country: '',
    city: '',
    gender: '',
    preferredLanguage: isLocale(locale) ? locale : 'en',
    timezone: '',
    objective: '',
    level: '',
    genderPreference: 'ANY',
    guardianName: '',
    guardianEmail: '',
    guardianPhone: '',
    guardianRelation: '',
    acceptTerms: false,
    acceptPrivacy: false,
    acceptMonitoring: false,
  });

  const isStudent = draft.accountType === 'STUDENT';
  const age = ageFrom(draft.dateOfBirth);
  const isMinor = age !== null && age < ADULT_AGE;

  const steps: Step[] = [
    ...(phoneVerified ? [] : (['phone'] as const)),
    'account',
    'profile',
    ...(isStudent ? (['learning'] as const) : []),
    'consent',
  ];
  const [step, setStep] = useState<Step>(phoneVerified ? 'account' : 'phone');
  const index = steps.indexOf(step);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  };

  const stepLabel: Record<Step, string> = {
    phone: t('stepPhone'),
    account: t('stepAccount'),
    profile: t('stepProfile'),
    learning: t('stepLearning'),
    consent: t('stepConsent'),
  };

  function validate(current: Step): Errors {
    const found: Errors = {};
    if (current === 'account' && !draft.accountType) found.accountType = t('account.required');
    if (current === 'profile') {
      if (age === null) found.dateOfBirth = t('profile.errorDateOfBirth');
      if (!draft.country) found.country = t('profile.errorCountry');
      if (!draft.timezone) found.timezone = t('profile.errorTimezone');
    }
    if (current === 'learning') {
      if (!draft.objective) found.objective = t('learning.errorObjective');
      if (!draft.level) found.level = t('learning.errorLevel');
      if (
        isMinor &&
        (!draft.guardianName.trim() ||
          !/^\S+@\S+\.\S+$/.test(draft.guardianEmail) ||
          !/^\+[1-9]\d{7,14}$/.test(draft.guardianPhone.replace(/[\s()-]/g, '')) ||
          !draft.guardianRelation)
      ) {
        found.guardianName = t('learning.errorGuardian');
      }
    }
    if (
      current === 'consent' &&
      !(draft.acceptTerms && draft.acceptPrivacy && draft.acceptMonitoring)
    ) {
      found.form = t('consent.required');
    }
    return found;
  }

  const goNext = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validate(step);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    if (step === 'account' && !draft.timezone) {
      // Detected here, in an event, so server and client renders never differ.
      set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
    if (step === 'consent') return submit();
    setStep(steps[index + 1] ?? 'consent');
  };

  const goBack = () => {
    setErrors({});
    const previous = steps[index - 1];
    if (previous && previous !== 'phone') setStep(previous);
  };

  function submit() {
    if (!draft.accountType) return;
    const request: OnboardingRequest = {
      accountType: draft.accountType,
      dateOfBirth: draft.dateOfBirth,
      country: draft.country,
      city: draft.city.trim() || undefined,
      gender: draft.gender || undefined,
      preferredLanguage: draft.preferredLanguage,
      timezone: draft.timezone,
      acceptTerms: true,
      acceptPrivacy: true,
      acceptMonitoring: true,
      learner:
        isStudent && draft.objective && draft.level
          ? {
              learningObjective: draft.objective,
              currentLevel: draft.level,
              genderPreference: draft.genderPreference,
            }
          : undefined,
      guardian:
        isStudent && isMinor
          ? {
              fullName: draft.guardianName.trim(),
              email: draft.guardianEmail.trim(),
              phone: draft.guardianPhone.replace(/[\s()-]/g, ''),
              relation: draft.guardianRelation,
            }
          : undefined,
    };
    startTransition(async () => {
      const result = await finishOnboarding(request);
      if (result.ok) {
        router.replace(next ?? result.data.home);
        return;
      }
      if (result.error.code === 'already-onboarded') {
        router.replace('/dashboard');
        return;
      }
      setErrors({ form: problem(result.error) });
    });
  }

  return (
    <div className="space-y-lg pt-md">
      <header className="space-y-xs">
        <h1 className="headline text-h2">{name ? t('greeting', { name }) : t('greetingAnon')}</h1>
        <p className="text-body-lg text-ink-2">{t('intro')}</p>
      </header>

      <nav aria-label={t('stepOf', { current: index + 1, total: steps.length })}>
        <p className="mb-xs text-body-sm text-ink-3">
          {t('stepOf', { current: index + 1, total: steps.length })}
        </p>
        <ol className="flex gap-1.5">
          {steps.map((s, i) => (
            <li key={s} aria-current={s === step ? 'step' : undefined} className="flex-1 space-y-1">
              <span className={cn('block h-1 rounded-full', i <= index ? 'bg-green' : 'bg-rule')} />
              <span
                className={cn(
                  'hidden text-label sm:block',
                  s === step ? 'text-ink-1' : 'text-ink-3',
                )}
              >
                {stepLabel[s]}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <div className="rounded-xl border border-rule bg-paper-raised p-lg">
        {step === 'phone' && !phoneDone ? (
          <PhoneStep
            initialPhone={phone}
            onVerified={() => {
              setPhoneDone(true);
              setStep('account');
            }}
          />
        ) : (
          <form onSubmit={goNext} noValidate className="space-y-lg">
            {step === 'account' && (
              <fieldset className="space-y-sm">
                <legend className="mb-sm headline text-h3">{t('account.title')}</legend>
                <div
                  role="radiogroup"
                  aria-describedby={describedBy('accountType', { error: errors.accountType })}
                  className="grid gap-sm"
                >
                  {ACCOUNT_TYPES.map((type) => (
                    <label
                      key={type}
                      className={cn(
                        'flex cursor-pointer gap-sm rounded-lg border p-md transition-colors duration-[250ms]',
                        draft.accountType === type
                          ? 'border-primary bg-green-tint'
                          : 'border-rule-strong hover:border-primary',
                      )}
                    >
                      <input
                        type="radio"
                        name="accountType"
                        value={type}
                        checked={draft.accountType === type}
                        onChange={() => set('accountType', type)}
                        className="mt-1.5 size-4 accent-[var(--green)]"
                      />
                      <span>
                        <span className="block text-body font-medium text-ink-1">
                          {t(`account.${type}.title`)}
                        </span>
                        <span className="text-body-sm text-ink-2">{t(`account.${type}.body`)}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.accountType && (
                  <p id="accountType-error" className="text-body-sm text-danger">
                    {errors.accountType}
                  </p>
                )}
              </fieldset>
            )}

            {step === 'profile' && <ProfileFields draft={draft} errors={errors} set={set} />}

            {step === 'learning' && (
              <fieldset className="space-y-md">
                <legend className="mb-sm headline text-h3">{t('learning.title')}</legend>
                <Field id="objective" label={t('learning.objective')} error={errors.objective}>
                  <NativeSelect
                    id="objective"
                    value={draft.objective}
                    onChange={(e) => set('objective', e.target.value as Specialization)}
                    aria-invalid={Boolean(errors.objective)}
                    aria-describedby={describedBy('objective', { error: errors.objective })}
                  >
                    <option value="" disabled>
                      —
                    </option>
                    {SPECIALIZATIONS.map((s) => (
                      <option key={s} value={s}>
                        {tEnums(`specialization.${s}`)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field id="level" label={t('learning.level')} error={errors.level}>
                  <NativeSelect
                    id="level"
                    value={draft.level}
                    onChange={(e) => set('level', e.target.value as LearnerLevel)}
                    aria-invalid={Boolean(errors.level)}
                    aria-describedby={describedBy('level', { error: errors.level })}
                  >
                    <option value="" disabled>
                      —
                    </option>
                    {LEARNER_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {tEnums(`level.${level}`)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field id="genderPreference" label={t('learning.genderPreference')}>
                  <NativeSelect
                    id="genderPreference"
                    value={draft.genderPreference}
                    onChange={(e) => set('genderPreference', e.target.value as GenderPreference)}
                  >
                    {GENDER_PREFERENCES.map((g) => (
                      <option key={g} value={g}>
                        {tEnums(`genderPreference.${g}`)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>

                {isMinor && (
                  <fieldset className="space-y-md rounded-lg border border-rule bg-paper p-md">
                    <legend className="px-1 text-body font-medium text-ink-1">
                      {t('learning.guardianTitle')}
                    </legend>
                    <p className="text-body-sm text-ink-2">
                      {t('learning.minorNote', { age: ADULT_AGE })}
                    </p>
                    <div className="grid gap-md sm:grid-cols-2">
                      <Field id="guardianName" label={t('learning.guardianName')}>
                        <Input
                          id="guardianName"
                          autoComplete="off"
                          value={draft.guardianName}
                          onChange={(e) => set('guardianName', e.target.value)}
                        />
                      </Field>
                      <Field id="guardianRelation" label={t('learning.guardianRelation')}>
                        <NativeSelect
                          id="guardianRelation"
                          value={draft.guardianRelation}
                          onChange={(e) =>
                            set('guardianRelation', e.target.value as Draft['guardianRelation'])
                          }
                        >
                          <option value="" disabled>
                            —
                          </option>
                          {RELATIONS.map((r) => (
                            <option key={r} value={r}>
                              {tEnums(`relation.${r}`)}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>
                      <Field id="guardianEmail" label={t('learning.guardianEmail')}>
                        <Input
                          id="guardianEmail"
                          type="email"
                          dir="ltr"
                          value={draft.guardianEmail}
                          onChange={(e) => set('guardianEmail', e.target.value)}
                        />
                      </Field>
                      <Field id="guardianPhone" label={t('learning.guardianPhone')}>
                        <Input
                          id="guardianPhone"
                          type="tel"
                          dir="ltr"
                          placeholder={t('phone.placeholder')}
                          value={draft.guardianPhone}
                          onChange={(e) => set('guardianPhone', e.target.value)}
                        />
                      </Field>
                    </div>
                    {errors.guardianName && (
                      <p role="alert" className="text-body-sm text-danger">
                        {errors.guardianName}
                      </p>
                    )}
                  </fieldset>
                )}
              </fieldset>
            )}

            {step === 'consent' && (
              <fieldset className="space-y-md">
                <legend className="mb-sm headline text-h3">{t('consent.title')}</legend>
                {(
                  [
                    [
                      'acceptTerms',
                      t.rich('consent.terms', {
                        link: (c) => <LegalLink slug="terms">{c}</LegalLink>,
                      }),
                    ],
                    [
                      'acceptPrivacy',
                      t.rich('consent.privacy', {
                        link: (c) => <LegalLink slug="privacy">{c}</LegalLink>,
                      }),
                    ],
                    ['acceptMonitoring', t('consent.monitoring')],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex gap-sm">
                    <Checkbox
                      id={key}
                      checked={draft[key]}
                      onCheckedChange={(checked) => set(key, checked === true)}
                      className="mt-1.5 size-5"
                    />
                    <label htmlFor={key} className="text-body text-ink-1">
                      {label}
                    </label>
                  </div>
                ))}
              </fieldset>
            )}

            {errors.form && (
              <p role="alert" className="rounded-md bg-paper-sunken p-sm text-body-sm text-danger">
                {errors.form}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-sm border-t border-rule pt-md">
              {index > 0 && steps[index - 1] !== 'phone' ? (
                <Button variant="ghost" onClick={goBack} disabled={pending}>
                  {t('back')}
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={pending}>
                {step === 'consent'
                  ? pending
                    ? t('consent.submitting')
                    : t('consent.submit')
                  : t('next')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function LegalLink({ slug, children }: { slug: 'terms' | 'privacy'; children: ReactNode }) {
  return (
    <Link
      href={`/legal/${slug}`}
      target="_blank"
      className="text-primary underline decoration-rule-strong underline-offset-4 hover:decoration-primary"
    >
      {children}
    </Link>
  );
}

interface ProfileFieldsProps {
  draft: Draft;
  errors: Errors;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
}

function ProfileFields({ draft, errors, set }: ProfileFieldsProps) {
  const t = useTranslations('onboarding.profile');
  const tCommon = useTranslations('common');
  const tEnums = useTranslations('enums');
  const tLanguage = useTranslations('languages');
  const locale = useLocale();

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const collator = new Intl.Collator(locale);
    const rest = COUNTRY_CODES.filter((code) => !COMMON_COUNTRIES.includes(code))
      .map((code) => ({ code, name: names.of(code) ?? code }))
      .sort((a, b) => collator.compare(a.name, b.name));
    const common = COMMON_COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code }));
    return { common, rest };
  }, [locale]);

  const timezones = useMemo(() => {
    const zones = Intl.supportedValuesOf('timeZone');
    return draft.timezone && !zones.includes(draft.timezone) ? [draft.timezone, ...zones] : zones;
  }, [draft.timezone]);

  return (
    <fieldset className="space-y-md">
      <legend className="mb-sm headline text-h3">{t('title')}</legend>
      <div className="grid gap-md sm:grid-cols-2">
        <Field id="dateOfBirth" label={t('dateOfBirth')} error={errors.dateOfBirth}>
          <Input
            id="dateOfBirth"
            type="date"
            autoComplete="bday"
            value={draft.dateOfBirth}
            onChange={(e) => set('dateOfBirth', e.target.value)}
            aria-invalid={Boolean(errors.dateOfBirth)}
            aria-describedby={describedBy('dateOfBirth', { error: errors.dateOfBirth })}
          />
        </Field>
        <Field id="gender" label={t('gender')} optionalLabel={tCommon('optional')}>
          <NativeSelect
            id="gender"
            value={draft.gender}
            onChange={(e) => set('gender', e.target.value as Gender | '')}
          >
            <option value="">{t('genderUnset')}</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {tEnums(`gender.${g}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="country" label={t('country')} error={errors.country}>
          <NativeSelect
            id="country"
            autoComplete="country"
            value={draft.country}
            onChange={(e) => set('country', e.target.value)}
            aria-invalid={Boolean(errors.country)}
            aria-describedby={describedBy('country', { error: errors.country })}
          >
            <option value="" disabled>
              {t('chooseCountry')}
            </option>
            {countries.common.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
            <option disabled>──────────</option>
            {countries.rest.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="city" label={t('city')} optionalLabel={tCommon('optional')}>
          <Input
            id="city"
            autoComplete="address-level2"
            maxLength={100}
            value={draft.city}
            onChange={(e) => set('city', e.target.value)}
          />
        </Field>
        <Field id="preferredLanguage" label={t('language')}>
          <NativeSelect
            id="preferredLanguage"
            value={draft.preferredLanguage}
            onChange={(e) => set('preferredLanguage', e.target.value === 'ur' ? 'ur' : 'en')}
          >
            <option value="en">{tLanguage('en')}</option>
            <option value="ur">{tLanguage('ur')}</option>
          </NativeSelect>
        </Field>
        <Field id="timezone" label={t('timezone')} hint={t('timezoneHint')} error={errors.timezone}>
          <NativeSelect
            id="timezone"
            dir="ltr"
            value={draft.timezone}
            onChange={(e) => set('timezone', e.target.value)}
            aria-invalid={Boolean(errors.timezone)}
            aria-describedby={describedBy('timezone', { error: errors.timezone, hint: 'hint' })}
          >
            {timezones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll('_', ' ')}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
    </fieldset>
  );
}
