'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { confirmPhone, sendPhoneCode } from '@/app/[locale]/(auth)/onboarding/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { describedBy, Field } from './field';

const E164 = /^\+[1-9]\d{7,14}$/;

function normalisePhone(value: string): string {
  return value.replace(/[\s()-]/g, '');
}

/** Ticks once a second while `until` is in the future; returns seconds left. */
function useSecondsUntil(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

interface PhoneStepProps {
  initialPhone: string | null;
  onVerified: () => void;
}

/** PRD §5: phone OTP before anything else. The API sends and checks the code. */
export function PhoneStep({ initialPhone, onVerified }: PhoneStepProps) {
  const t = useTranslations('onboarding.phone');
  const problem = useProblemMessage();
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const waitSeconds = useSecondsUntil(resendAt);

  const send = (target: string) => {
    setError(undefined);
    startTransition(async () => {
      const result = await sendPhoneCode(target);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setSentTo(target);
      setCode('');
      setResendAt(Date.parse(result.data.resendAfter));
    });
  };

  const onSend = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = normalisePhone(phone);
    if (!E164.test(target)) {
      setError(t('invalidPhone'));
      return;
    }
    send(target);
  };

  const onVerify = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError(t('invalidCode'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await confirmPhone(code);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      onVerified();
    });
  };

  if (!sentTo) {
    return (
      <form onSubmit={onSend} noValidate className="space-y-md">
        <div className="space-y-xs">
          <h2 className="headline text-h3">{t('title')}</h2>
          <p className="text-body text-ink-2">{t('body')}</p>
        </div>
        <Field id="phone" label={t('label')} error={error}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            value={phone}
            placeholder={t('placeholder')}
            onChange={(event) => setPhone(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy('phone', { error })}
            className="text-start"
          />
        </Field>
        <Button type="submit" disabled={pending}>
          {pending ? t('sending') : t('send')}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onVerify} noValidate className="space-y-md">
      <div className="space-y-xs">
        <h2 className="headline text-h3">{t('title')}</h2>
      </div>
      <Field id="otp" label={t('codeLabel')} hint={t('codeHint', { phone: sentTo })} error={error}>
        <Input
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          dir="ltr"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy('otp', { error, hint: 'hint' })}
          className="max-w-48 text-center tabular text-lg tracking-[0.4em]"
        />
      </Field>
      <div className="flex flex-wrap items-center gap-sm">
        <Button type="submit" disabled={pending}>
          {pending ? t('verifying') : t('verify')}
        </Button>
        <Button variant="ghost" disabled={pending || waitSeconds > 0} onClick={() => send(sentTo)}>
          {t('resend')}
        </Button>
        <Button variant="link" onClick={() => setSentTo(null)}>
          {t('changeNumber')}
        </Button>
      </div>
      {waitSeconds > 0 && (
        <p className="text-body-sm text-ink-3">{t('resendIn', { seconds: waitSeconds })}</p>
      )}
    </form>
  );
}
