'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { decideLinkAction } from '@/app/[locale]/(public)/guardian-consent/[token]/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button, buttonVariants } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';

type Viewer = 'signed-out' | 'needs-onboarding' | 'ready';

/**
 * Confirm or decline from the guardian link. Confirming links the learner to
 * the guardian's own account, so it needs one; declining does not.
 */
export function GuardianLinkDecision({
  token,
  viewer,
  signInHref,
  onboardingHref,
  learnerName,
}: {
  token: string;
  viewer: Viewer;
  signInHref: string;
  onboardingHref: string;
  learnerName: string;
}) {
  const t = useTranslations('account.link');
  const problem = useProblemMessage();
  const [done, setDone] = useState<'CONFIRMED' | 'DECLINED' | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const decide = (decision: 'confirm' | 'decline') =>
    startTransition(async () => {
      const result = await decideLinkAction(token, decision);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setDone(result.data.state);
    });

  if (done) {
    return (
      <div role="status" className="space-y-sm">
        <p className="headline text-h3">{t(`done.${done}.title`)}</p>
        <p className="text-body text-ink-2">{t(`done.${done}.body`, { name: learnerName })}</p>
        {done === 'CONFIRMED' && (
          <ButtonLink href="/app/parent">{t('done.CONFIRMED.cta')}</ButtonLink>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-md">
      <div className="flex flex-wrap gap-sm">
        {viewer === 'ready' && (
          <Button disabled={pending} onClick={() => decide('confirm')}>
            {t('confirm')}
          </Button>
        )}
        {viewer === 'signed-out' && (
          <a href={signInHref} className={buttonVariants()}>
            {t('signInToConfirm')}
          </a>
        )}
        {viewer === 'needs-onboarding' && (
          <ButtonLink href={onboardingHref}>{t('finishSignUp')}</ButtonLink>
        )}
        <Button variant="outline" disabled={pending} onClick={() => decide('decline')}>
          {t('decline')}
        </Button>
      </div>
      {viewer === 'signed-out' && <p className="text-body-sm text-ink-3">{t('signInHint')}</p>}
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
