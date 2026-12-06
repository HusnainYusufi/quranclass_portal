'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { updateProfileAction } from '@/app/[locale]/app/ustad/profile/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

const HEADLINE_MAX = 160;
const BIO_MAX = 4000;

interface ProfileFormProps {
  acceptingBookings: boolean;
  headline: string;
  bio: string;
  /** Bookings can be paused only once the profile is live. */
  canToggle: boolean;
}

/** What an approved Ustad may change themselves: bookings on or off, headline and bio. */
export function ProfileForm({ acceptingBookings, headline, bio, canToggle }: ProfileFormProps) {
  const t = useTranslations('ustadProfile.form');
  const problem = useProblemMessage();
  const [accepting, setAccepting] = useState(acceptingBookings);
  const [draft, setDraft] = useState({ headline, bio });
  const [error, setError] = useState<string>();
  const [toggling, startToggle] = useTransition();
  const [saving, startSave] = useTransition();

  const toggle = (next: boolean) => {
    setAccepting(next);
    startToggle(async () => {
      const result = await updateProfileAction({ acceptingBookings: next });
      if (!result.ok) {
        setAccepting(!next);
        toast.error(problem(result.error));
        return;
      }
      toast.success(next ? t('resumed') : t('paused'));
    });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(undefined);
    startSave(async () => {
      const result = await updateProfileAction({
        headline: draft.headline.trim() || null,
        bio: draft.bio.trim() || null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('saved'));
    });
  };

  return (
    <div className="space-y-lg">
      <section
        aria-labelledby="bookings-title"
        className="flex items-start justify-between gap-md rounded-2xl border border-rule bg-paper-raised p-lg"
      >
        <div className="space-y-xs">
          <h2 id="bookings-title" className="text-body font-medium text-ink-1">
            {t('bookingsTitle')}
          </h2>
          <p id="bookings-hint" className="max-w-[52ch] text-body-sm text-ink-3">
            {canToggle ? (accepting ? t('bookingsOn') : t('bookingsOff')) : t('bookingsLocked')}
          </p>
        </div>
        <Switch
          checked={accepting}
          onCheckedChange={toggle}
          disabled={!canToggle || toggling}
          aria-labelledby="bookings-title"
          aria-describedby="bookings-hint"
          className="mt-1"
        />
      </section>
      <form
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="public-title"
        className="space-y-md rounded-2xl border border-rule bg-paper-raised p-lg"
      >
        <div className="space-y-xs">
          <h2 id="public-title" className="text-body font-medium text-ink-1">
            {t('publicTitle')}
          </h2>
          <p className="text-body-sm text-ink-3">{t('publicBody')}</p>
        </div>
        <Field
          id="profile-headline"
          label={t('headline')}
          hint={t('remaining', { count: HEADLINE_MAX - draft.headline.length })}
        >
          <Input
            id="profile-headline"
            dir="auto"
            value={draft.headline}
            maxLength={HEADLINE_MAX}
            onChange={(e) => setDraft((d) => ({ ...d, headline: e.target.value }))}
            aria-describedby={describedBy('profile-headline', { hint: 'hint' })}
          />
        </Field>
        <Field
          id="profile-bio"
          label={t('bio')}
          hint={t('remaining', { count: BIO_MAX - draft.bio.length })}
        >
          <Textarea
            id="profile-bio"
            dir="auto"
            rows={8}
            value={draft.bio}
            maxLength={BIO_MAX}
            onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
            aria-describedby={describedBy('profile-bio', { hint: 'hint' })}
          />
        </Field>
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? t('saving') : t('save')}
          </Button>
        </div>
      </form>
    </div>
  );
}
