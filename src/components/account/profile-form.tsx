'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { saveProfileAction } from '@/app/[locale]/app/(account)/settings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { usePathname, useRouter } from '@/i18n/navigation';
import { COMMON_COUNTRIES, COUNTRY_CODES } from '@/lib/countries';

export interface ProfileDraft {
  fullName: string;
  city: string;
  country: string;
  gender: '' | 'MALE' | 'FEMALE';
  preferredLanguage: 'en' | 'ur';
  timezone: string;
}

/** Name, place, language and time zone (PATCH /me). Saving a new language switches the portal to it. */
export function ProfileForm({ initial }: { initial: ProfileDraft }) {
  const t = useTranslations('account.profile');
  const tEnums = useTranslations('enums');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const problem = useProblemMessage();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(undefined);
  };

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const collator = new Intl.Collator(locale);
    const named = (code: string) => ({ code, name: names.of(code) ?? code });
    return {
      common: COMMON_COUNTRIES.map(named),
      rest: COUNTRY_CODES.filter((code) => !COMMON_COUNTRIES.includes(code))
        .map(named)
        .sort((a, b) => collator.compare(a.name, b.name)),
    };
  }, [locale]);

  const timezones = useMemo(() => {
    const zones = Intl.supportedValuesOf('timeZone');
    return draft.timezone && !zones.includes(draft.timezone) ? [draft.timezone, ...zones] : zones;
  }, [draft.timezone]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.fullName.trim().length < 2 || !draft.country || !draft.timezone) {
      setError(t('errorRequired'));
      return;
    }
    startTransition(async () => {
      const result = await saveProfileAction(draft);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('saved'));
      if (result.data.preferredLanguage !== locale) {
        router.replace(pathname, { locale: result.data.preferredLanguage });
      }
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-md">
      <div className="grid gap-md sm:grid-cols-2">
        <Field id="profile-name" label={t('fullName')}>
          <Input
            id="profile-name"
            autoComplete="name"
            dir="auto"
            value={draft.fullName}
            onChange={(e) => set('fullName', e.target.value)}
          />
        </Field>
        <Field id="profile-gender" label={t('gender')} optionalLabel={t('optional')}>
          <NativeSelect
            id="profile-gender"
            value={draft.gender}
            onChange={(e) => set('gender', e.target.value as ProfileDraft['gender'])}
          >
            <option value="">{t('genderUnset')}</option>
            <option value="MALE">{tEnums('gender.MALE')}</option>
            <option value="FEMALE">{tEnums('gender.FEMALE')}</option>
          </NativeSelect>
        </Field>
        <Field id="profile-country" label={t('country')}>
          <NativeSelect
            id="profile-country"
            autoComplete="country"
            value={draft.country}
            onChange={(e) => set('country', e.target.value)}
          >
            <option value="" disabled>
              {t('choose')}
            </option>
            <optgroup label={t('commonCountries')}>
              {countries.common.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('allCountries')}>
              {countries.rest.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </NativeSelect>
        </Field>
        <Field id="profile-city" label={t('city')} optionalLabel={t('optional')}>
          <Input
            id="profile-city"
            autoComplete="address-level2"
            dir="auto"
            value={draft.city}
            onChange={(e) => set('city', e.target.value)}
          />
        </Field>
        <Field id="profile-language" label={t('language')} hint={t('languageHint')}>
          <NativeSelect
            id="profile-language"
            value={draft.preferredLanguage}
            onChange={(e) => set('preferredLanguage', e.target.value as 'en' | 'ur')}
            aria-describedby="profile-language-hint"
          >
            <option value="en">English</option>
            <option value="ur">اردو</option>
          </NativeSelect>
        </Field>
        <Field id="profile-timezone" label={t('timezone')} hint={t('timezoneHint')}>
          <NativeSelect
            id="profile-timezone"
            value={draft.timezone}
            onChange={(e) => set('timezone', e.target.value)}
            aria-describedby="profile-timezone-hint"
          >
            {timezones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll('_', ' ')}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? t('saving') : t('save')}
      </Button>
    </form>
  );
}
