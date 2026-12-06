'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { acceptAgreementAction } from '@/app/[locale]/app/ustad/profile/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Link } from '@/i18n/navigation';

/** Approved Ustads accept the agreement before their profile is published (PRD §6). */
export function AgreementCard({ version }: { version: string }) {
  const t = useTranslations('ustadProfile.agreement');
  const problem = useProblemMessage();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!checked) {
      setError(t('errorRequired'));
      document.getElementById('agreement-accept')?.focus();
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await acceptAgreementAction({ acceptAgreement: true });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('accepted'));
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-labelledby="agreement-title"
      className="relative overflow-hidden rounded-2xl bg-green p-lg text-on-green"
    >
      <p className="label-caps text-gold">{t('eyebrow')}</p>
      <h2 id="agreement-title" className="mt-xs headline text-h2">
        {t('title')}
      </h2>
      <p className="mt-sm max-w-[60ch] text-body text-on-green/80">{t('body')}</p>
      <div className="mt-md flex gap-sm">
        <Checkbox
          id="agreement-accept"
          checked={checked}
          onCheckedChange={(value) => {
            setChecked(value === true);
            setError(undefined);
          }}
          className="mt-1 size-5 border-on-green/60 data-[state=checked]:border-gold data-[state=checked]:bg-gold data-[state=checked]:text-ink-1"
          aria-describedby={error ? 'agreement-error' : undefined}
        />
        <label htmlFor="agreement-accept" className="text-body-sm">
          {t.rich('accept', {
            version,
            link: (chunks) => (
              <Link
                href="/legal/teacher-agreement"
                target="_blank"
                className="underline underline-offset-4"
              >
                {chunks}
              </Link>
            ),
          })}
        </label>
      </div>
      {error && (
        <p id="agreement-error" role="alert" className="mt-sm text-body-sm text-gold">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={pending}
        className="mt-md bg-gold text-ink-1 hover:bg-gold/90"
      >
        {pending ? t('accepting') : t('submit')}
      </Button>
    </form>
  );
}
