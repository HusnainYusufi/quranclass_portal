'use client';

import { MailIcon, PhoneIcon, ShieldAlertIcon, ShieldCheckIcon } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  changeGuardianAction,
  resendGuardianAction,
} from '@/app/[locale]/app/(account)/settings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  GUARDIAN_RELATIONS,
  type GuardianConsentView,
  type GuardianRelation,
} from '@/lib/api/account-shared';

/**
 * A minor's guardian (PRD §5, §28): who was asked, whether they confirmed,
 * and the two ways forward: send the link again, or name someone else.
 */
export function GuardianPanel({ view, timeZone }: { view: GuardianConsentView; timeZone: string }) {
  const t = useTranslations('account.guardian');
  const tEnums = useTranslations('enums');
  const format = useFormatter();
  const now = useNow({ updateInterval: 30_000 });
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone });

  const granted = view.status === 'GRANTED';
  const request = view.request;
  const waitUntil =
    request?.resendAvailableAt && new Date(request.resendAvailableAt) > now
      ? request.resendAvailableAt
      : null;
  const canChange = !granted;

  const resend = () =>
    startTransition(async () => {
      const result = await resendGuardianAction();
      if (result.ok) toast.success(t('resent'));
      else toast.error(problem(result.error));
    });

  return (
    <div className="space-y-md">
      <div
        className={`flex gap-sm rounded-lg border p-md ${
          granted ? 'border-rule bg-green-tint' : 'border-warn/40 bg-paper-sunken'
        }`}
      >
        {granted ? (
          <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-green" />
        ) : (
          <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn" />
        )}
        <div className="space-y-1">
          <p className="font-medium text-ink-1">{t(`status.${view.status}`)}</p>
          <p className="text-body-sm text-ink-2">{t(`statusBody.${view.status}`)}</p>
        </div>
      </div>

      {view.guardian && (
        <dl className="grid gap-x-md gap-y-xs text-body-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-3">{t('name')}</dt>
          <dd dir="auto" className="text-ink-1">
            {view.guardian.fullName} · {tEnums(`relation.${view.guardian.relation}`)}
          </dd>
          {view.guardian.emailHint && (
            <>
              <dt className="text-ink-3">{t('email')}</dt>
              <dd dir="ltr" className="flex items-center gap-1.5 text-ink-1 rtl:justify-end">
                <MailIcon aria-hidden="true" className="size-4 text-ink-3" />
                {view.guardian.emailHint}
              </dd>
            </>
          )}
          {view.guardian.phoneHint && (
            <>
              <dt className="text-ink-3">{t('phone')}</dt>
              <dd dir="ltr" className="flex items-center gap-1.5 text-ink-1 rtl:justify-end">
                <PhoneIcon aria-hidden="true" className="size-4 text-ink-3" />
                {view.guardian.phoneHint}
              </dd>
            </>
          )}
          {request && !granted && (
            <>
              <dt className="text-ink-3">{t('link')}</dt>
              <dd className="text-ink-1">
                {request.state === 'PENDING'
                  ? t('linkPending', { expires: when(request.expiresAt) })
                  : t(`linkState.${request.state}`)}
              </dd>
            </>
          )}
        </dl>
      )}

      {canChange && (
        <div className="flex flex-wrap items-center gap-sm">
          {view.guardian && request?.canResend !== false && (
            <Button
              variant="outline"
              size="sm"
              disabled={pending || waitUntil !== null}
              onClick={resend}
            >
              {pending ? t('sending') : t('resend')}
            </Button>
          )}
          <ChangeGuardianDialog hasGuardian={view.guardian !== null} />
          {waitUntil && (
            <p className="text-body-sm text-ink-3" aria-live="polite">
              {t('resendAfter', {
                time: format.dateTime(new Date(waitUntil), { timeStyle: 'short', timeZone }),
              })}
            </p>
          )}
          {request?.canResend === false && (
            <p className="text-body-sm text-ink-3">{t('resendLimit')}</p>
          )}
        </div>
      )}
    </div>
  );
}

interface ContactDraft {
  fullName: string;
  email: string;
  phone: string;
  relation: GuardianRelation | '';
}

const EMPTY: ContactDraft = { fullName: '', email: '', phone: '', relation: '' };

function ChangeGuardianDialog({ hasGuardian }: { hasGuardian: boolean }) {
  const t = useTranslations('account.guardian');
  const tEnums = useTranslations('enums');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ContactDraft>(EMPTY);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof ContactDraft>(key: K, value: ContactDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(undefined);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.fullName.trim() || !draft.email.trim() || !draft.phone.trim() || !draft.relation) {
      setError(t('errorRequired'));
      return;
    }
    startTransition(async () => {
      const result = await changeGuardianAction(draft);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('changed'));
      setDraft(EMPTY);
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={hasGuardian ? 'ghost' : 'default'} size="sm">
          {hasGuardian ? t('changeGuardian') : t('addGuardian')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>{t('dialogBody')}</DialogDescription>
          </DialogHeader>
          <Field id="guardian-name" label={t('name')}>
            <Input
              id="guardian-name"
              dir="auto"
              autoComplete="off"
              value={draft.fullName}
              onChange={(e) => set('fullName', e.target.value)}
            />
          </Field>
          <div className="grid gap-md sm:grid-cols-2">
            <Field id="guardian-email" label={t('email')}>
              <Input
                id="guardian-email"
                type="email"
                dir="ltr"
                autoComplete="off"
                value={draft.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </Field>
            <Field id="guardian-phone" label={t('phone')} hint={t('phoneHint')}>
              <Input
                id="guardian-phone"
                type="tel"
                dir="ltr"
                autoComplete="off"
                value={draft.phone}
                aria-describedby="guardian-phone-hint"
                onChange={(e) => set('phone', e.target.value)}
              />
            </Field>
          </div>
          <Field id="guardian-relation" label={t('relation')}>
            <NativeSelect
              id="guardian-relation"
              value={draft.relation}
              onChange={(e) => set('relation', e.target.value as GuardianRelation | '')}
            >
              <option value="" disabled>
                {t('choose')}
              </option>
              {GUARDIAN_RELATIONS.map((relation) => (
                <option key={relation} value={relation}>
                  {tEnums(`relation.${relation}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t('sending') : t('sendLink')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
