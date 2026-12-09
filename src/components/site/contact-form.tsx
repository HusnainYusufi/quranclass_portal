'use client';

import { CheckCircle2Icon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { sendContactAction } from '@/app/[locale]/(public)/contact/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { Link } from '@/i18n/navigation';
import {
  CONTACT_LIMITS,
  CONTACT_PHONE,
  CONTACT_TOPICS,
  isContactTopic,
  type ContactTopic,
} from '@/lib/contact-shared';

type FieldName = 'name' | 'email' | 'phone' | 'topic' | 'message';
type Errors = Partial<Record<FieldName, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The public contact form (PRD §4). Validates in the browser, then on the
 * server, then in the API. The "website" field is a honeypot hidden from
 * people and assistive technology; bots that fill it get a silent receipt.
 */
export function ContactForm({ initialTopic }: { initialTopic?: string }) {
  const t = useTranslations('site.contact');
  const problem = useProblemMessage();
  const locale = useLocale();
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [topic, setTopic] = useState<ContactTopic | ''>(
    isContactTopic(initialTopic) ? initialTopic : '',
  );
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string>();
  const [receipt, setReceipt] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure(undefined);
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const input = {
      name: value('name'),
      email: value('email').toLowerCase(),
      phone: value('phone'),
      topic,
      message: value('message'),
      locale: locale === 'ur' ? 'ur' : 'en',
      website: value('website'),
    };
    const next: Errors = {};
    if (input.name.length < CONTACT_LIMITS.nameMin) next.name = t('nameRequired');
    if (!EMAIL.test(input.email)) next.email = t('emailInvalid');
    if (input.phone && !CONTACT_PHONE.test(input.phone)) next.phone = t('phoneInvalid');
    if (!input.topic) next.topic = t('topicRequired');
    if (input.message.length < CONTACT_LIMITS.messageMin) next.message = t('messageShort');
    setErrors(next);
    const first = (Object.keys(next) as FieldName[])[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#${CSS.escape(`${id}-${first}`)}`)?.focus();
      return;
    }
    startTransition(async () => {
      const result = await sendContactAction(input);
      if (!result.ok) {
        setFailure(problem(result.error));
        return;
      }
      setReceipt(result.data);
    });
  };

  if (receipt) {
    return (
      <div role="status" className="space-y-md rounded-xl border border-rule bg-paper-raised p-lg">
        <CheckCircle2Icon aria-hidden="true" className="size-6 text-green" />
        <h2 className="headline text-h3">{t('successTitle')}</h2>
        <p className="text-body text-ink-2">
          {t.rich('successBody', {
            number: receipt,
            ref: (chunks) => (
              <bdi dir="ltr" className="tabular font-medium text-ink-1">
                {chunks}
              </bdi>
            ),
          })}
        </p>
        <Button
          variant="outline"
          onClick={() => {
            setReceipt(undefined);
            setTopic('');
          }}
        >
          {t('another')}
        </Button>
      </div>
    );
  }

  const field = (name: FieldName) => `${id}-${name}`;
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-md">
      <div className="grid gap-md sm:grid-cols-2">
        <Field id={field('name')} label={t('name')} error={errors.name}>
          <Input
            id={field('name')}
            name="name"
            autoComplete="name"
            required
            maxLength={CONTACT_LIMITS.nameMax}
            dir="auto"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={describedBy(field('name'), { error: errors.name })}
          />
        </Field>
        <Field id={field('email')} label={t('email')} error={errors.email}>
          <Input
            id={field('email')}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            dir="ltr"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={describedBy(field('email'), { error: errors.email })}
          />
        </Field>
      </div>
      <div className="grid gap-md sm:grid-cols-2">
        <Field
          id={field('phone')}
          label={t('phone')}
          optionalLabel={t('optional')}
          hint={t('phoneHint')}
          error={errors.phone}
        >
          <Input
            id={field('phone')}
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={CONTACT_LIMITS.phoneMax}
            dir="ltr"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={describedBy(field('phone'), {
              error: errors.phone,
              hint: t('phoneHint'),
            })}
          />
        </Field>
        <Field id={field('topic')} label={t('topic')} error={errors.topic}>
          <NativeSelect
            id={field('topic')}
            name="topic"
            required
            value={topic}
            aria-invalid={Boolean(errors.topic)}
            aria-describedby={describedBy(field('topic'), { error: errors.topic })}
            onChange={(event) => setTopic(event.target.value as ContactTopic | '')}
          >
            <option value="">{t('topicChoose')}</option>
            {CONTACT_TOPICS.map((option) => (
              <option key={option} value={option}>
                {t(`topics.${option}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      {topic === 'SAFEGUARDING' && (
        <p className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">{t('safeguarding')}</p>
      )}
      <Field
        id={field('message')}
        label={t('message')}
        hint={t('messageHint')}
        error={errors.message}
      >
        <Textarea
          id={field('message')}
          name="message"
          rows={7}
          required
          maxLength={CONTACT_LIMITS.messageMax}
          dir="auto"
          aria-invalid={Boolean(errors.message)}
          aria-describedby={describedBy(field('message'), {
            error: errors.message,
            hint: t('messageHint'),
          })}
        />
      </Field>
      {/* Honeypot: off-screen, unfocusable and hidden from assistive technology. */}
      <div aria-hidden="true" className="absolute -start-[9999px] size-px overflow-hidden">
        <label htmlFor={`${id}-website`}>{t('website')}</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-body-sm text-ink-3">
        {t('privacy')}{' '}
        <Link
          href="/legal/privacy"
          className="text-green underline decoration-green/40 underline-offset-4 hover:decoration-green"
        >
          {t('privacyLink')}
        </Link>
      </p>
      {failure && (
        <p role="alert" className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">
          {failure}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t('sending') : t('send')}
      </Button>
    </form>
  );
}
