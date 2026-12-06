'use client';

import { CheckIcon, CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { submitApplicationAction } from '@/app/[locale]/app/application/actions';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import {
  isMissingKey,
  missingFor,
  missingMessageKey,
  STEPS,
  stepOf,
  type MissingKey,
} from './rules';
import { StepFrame, useStepAction, useWizard } from './wizard-context';

/** Step 7: what is still missing, the two agreements, and submit (or resubmit). */
export function ReviewStep() {
  const t = useTranslations('application.review');
  const tMissing = useTranslations('application.missing');
  const tSteps = useTranslations('application.steps');
  const { app, goTo, phoneVerified } = useWizard();
  const { pending, error, problemError, run } = useStepAction();
  const [agreement, setAgreement] = useState(false);
  const [conduct, setConduct] = useState(false);
  const [checkError, setCheckError] = useState<string>();

  const local = missingFor(app, phoneVerified);
  const fromApi =
    problemError?.code === 'application-incomplete' && Array.isArray(problemError.details?.missing)
      ? problemError.details.missing.filter(isMissingKey)
      : [];
  const missing: MissingKey[] = [...new Set([...local, ...fromApi])];
  const resubmit = app.status === 'DOCUMENTS_REQUIRED';

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!agreement || !conduct) {
      setCheckError(t('errorAgreements'));
      document.getElementById(agreement ? 'review-conduct' : 'review-agreement')?.focus();
      return;
    }
    setCheckError(undefined);
    run(() =>
      submitApplicationAction({ id: app.id, acceptAgreement: true, acceptCodeOfConduct: true }),
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <StepFrame
        title={resubmit ? t('titleResubmit') : t('title')}
        description={resubmit ? t('descriptionResubmit') : t('description')}
        footer={
          <>
            {(checkError ?? error) && (
              <p id="review-error" role="alert" className="text-body-sm text-danger">
                {checkError ?? error}
              </p>
            )}
            <div className="flex justify-end">
              <Button type="submit" size="lg" disabled={pending || missing.length > 0}>
                {pending ? t('submitting') : resubmit ? t('resubmit') : t('submit')}
              </Button>
            </div>
          </>
        }
      >
        <section aria-labelledby="review-checklist" className="space-y-sm">
          <h3 id="review-checklist" className="text-body font-medium text-ink-1">
            {missing.length === 0 ? t('allSet') : t('stillMissing', { count: missing.length })}
          </h3>
          <ul className="divide-y divide-rule rounded-xl border border-rule">
            {STEPS.filter((step) => step !== 'review').map((step) => {
              const items = missing.filter((key) => stepOf(key) === step);
              const done = items.length === 0;
              return (
                <li key={step} className="flex flex-wrap items-start gap-sm px-md py-sm">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full',
                      done ? 'bg-green-tint text-green-strong' : 'bg-gold-tint text-gold-ink',
                    )}
                  >
                    {done ? (
                      <CheckIcon className="size-3.5" />
                    ) : (
                      <CircleAlertIcon className="size-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-body-sm font-medium text-ink-1">
                      {tSteps(step)}
                      <span className="sr-only">: {done ? t('complete') : t('incomplete')}</span>
                    </p>
                    {!done && (
                      <ul className="mt-0.5 list-inside list-disc text-body-sm text-ink-3">
                        {items.map((key) => (
                          <li key={key}>{tMissing(missingMessageKey(key))}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {!done && (
                    <Button type="button" variant="link" onClick={() => goTo(step)}>
                      {t('fix', { step: tSteps(step) })}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <fieldset className="space-y-sm">
          <legend className="mb-1.5 text-body font-medium text-ink-1">{t('agreements')}</legend>
          <div className="flex gap-sm">
            <Checkbox
              id="review-agreement"
              checked={agreement}
              onCheckedChange={(value) => setAgreement(value === true)}
              className="mt-1 size-5"
              aria-describedby={checkError ? 'review-error' : undefined}
            />
            <label htmlFor="review-agreement" className="text-body-sm text-ink-1">
              {t.rich('agreement', {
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
          <div className="flex gap-sm">
            <Checkbox
              id="review-conduct"
              checked={conduct}
              onCheckedChange={(value) => setConduct(value === true)}
              className="mt-1 size-5"
              aria-describedby={checkError ? 'review-error' : undefined}
            />
            <label htmlFor="review-conduct" className="text-body-sm text-ink-1">
              {t.rich('conduct', {
                link: (chunks) => (
                  <Link
                    href="/legal/community-guidelines"
                    target="_blank"
                    className="underline underline-offset-4"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </label>
          </div>
        </fieldset>
        <p className="text-body-sm text-ink-3">{t('afterSubmit')}</p>
      </StepFrame>
    </form>
  );
}
