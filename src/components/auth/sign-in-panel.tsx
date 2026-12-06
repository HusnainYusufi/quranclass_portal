'use client';

import { signIn } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface SignInPanelProps {
  callbackUrl: string;
  locale: string;
  /** Open Keycloak's registration form instead of the login form. */
  register: boolean;
  /** Translated message. When present, sign-in waits for a click (no redirect loop). */
  error?: string;
}

/**
 * Sends the visitor to Keycloak's hosted sign-in, in their language. Starts on
 * its own unless there is an error to read first.
 */
export function SignInPanel({ callbackUrl, locale, register, error }: SignInPanelProps) {
  const t = useTranslations('auth');
  const [pending, setPending] = useState(false);
  const started = useRef(false);

  const start = (asRegistration: boolean) => {
    setPending(true);
    void signIn(
      'keycloak',
      { callbackUrl },
      { ui_locales: locale, ...(asRegistration ? { prompt: 'create' } : {}) },
    );
  };

  useEffect(() => {
    if (error || started.current) return;
    started.current = true;
    start(register);
    // Runs once on mount; `start` only reads props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-md rounded-xl border border-rule bg-paper-raised p-lg">
      {error ? (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      ) : (
        <p className="text-body text-ink-2" aria-live="polite">
          {pending ? t('redirecting') : t('ready')}
        </p>
      )}
      <div className="flex flex-wrap gap-sm">
        <Button onClick={() => start(false)} disabled={pending}>
          {t('continue')}
        </Button>
        <Button variant="outline" onClick={() => start(true)} disabled={pending}>
          {t('create')}
        </Button>
      </div>
    </div>
  );
}
