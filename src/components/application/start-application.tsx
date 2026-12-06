'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { startApplicationAction } from '@/app/[locale]/app/application/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { GENDERS, type Gender } from '@/lib/api/types';

const NEEDS = ['cnic', 'photo', 'certificates', 'references', 'payout'] as const;

/** Before the first draft: what to have ready, and the two fields that open a draft. */
export function StartApplication({ defaultName }: { defaultName: string }) {
  const t = useTranslations('application.start');
  const tEnums = useTranslations('enums');
  const problem = useProblemMessage();
  const [name, setName] = useState(defaultName);
  const [gender, setGender] = useState<Gender | ''>('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2 || !gender) {
      setError(t('errorRequired'));
      document.getElementById(name.trim().length < 2 ? 'start-name' : 'start-gender')?.focus();
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await startApplicationAction({ displayName: name.trim(), gender });
      if (!result.ok) setError(problem(result.error));
    });
  };

  return (
    <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section
        aria-labelledby="start-needs"
        className="relative overflow-hidden rounded-2xl bg-green px-lg py-xl text-on-green"
      >
        <h2 id="start-needs" className="headline text-h3">
          {t('needsTitle')}
        </h2>
        <p className="mt-xs max-w-[52ch] text-body text-on-green/80">{t('needsBody')}</p>
        <ul className="mt-lg grid gap-sm sm:grid-cols-2">
          {NEEDS.map((need) => (
            <li key={need} className="flex gap-sm text-body-sm">
              <span
                aria-hidden="true"
                className="mt-1.5 block size-1.5 shrink-0 rotate-45 bg-gold"
              />
              {t(`needs.${need}`)}
            </li>
          ))}
        </ul>
        <p className="mt-lg text-body-sm text-on-green/70">{t('timeNote')}</p>
      </section>
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-md rounded-2xl border border-rule bg-paper-raised p-lg"
      >
        <h2 className="headline text-h3">{t('formTitle')}</h2>
        <Field id="start-name" label={t('displayName')} hint={t('displayNameHint')}>
          <Input
            id="start-name"
            dir="auto"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-describedby={describedBy('start-name', { hint: 'hint', error })}
          />
        </Field>
        <Field id="start-gender" label={t('gender')} hint={t('genderHint')}>
          <NativeSelect
            id="start-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender | '')}
            aria-describedby={describedBy('start-gender', { hint: 'hint', error })}
          >
            <option value="" disabled>
              {t('choose')}
            </option>
            {GENDERS.map((value) => (
              <option key={value} value={value}>
                {tEnums(`gender.${value}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {error && (
          <p id="start-form-error" role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t('starting') : t('start')}
        </Button>
      </form>
    </div>
  );
}
