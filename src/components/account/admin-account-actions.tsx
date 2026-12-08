'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  accountStatusAction,
  updateAccountAction,
} from '@/app/[locale]/admin/students/[id]/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { AccountStatus, AdminUserDetail } from '@/lib/api/account-shared';

/** Support actions on one customer account (PRD §20). The API audits and notifies. */
export function AdminAccountActions({
  user,
  canManage,
  closureBlocked,
}: {
  user: AdminUserDetail;
  canManage: boolean;
  /** Open bookings stop deactivation; suspension is still possible. */
  closureBlocked: boolean;
}) {
  const t = useTranslations('account.admin');
  if (!canManage) return <p className="text-body-sm text-ink-3">{t('readOnly')}</p>;
  const status: AccountStatus = user.status;
  return (
    <div className="flex flex-wrap gap-sm">
      <EditAccountDialog user={user} />
      {status === 'ACTIVE' && (
        <ReasonDialog
          trigger={t('suspend')}
          title={t('suspendTitle', { name: user.fullName })}
          description={t('suspendBody')}
          label={t('reason')}
          confirm={t('suspend')}
          done={t('suspended')}
          destructive
          onConfirm={(reason) => accountStatusAction(user.id, 'suspend', reason)}
        />
      )}
      {status !== 'ACTIVE' && (
        <ReasonDialog
          trigger={t('reactivate')}
          title={t('reactivateTitle', { name: user.fullName })}
          description={t('reactivateBody')}
          label={t('reason')}
          confirm={t('reactivate')}
          done={t('reactivated')}
          onConfirm={(reason) => accountStatusAction(user.id, 'reactivate', reason)}
        />
      )}
      {status !== 'DEACTIVATED' && !closureBlocked && (
        <ReasonDialog
          trigger={t('deactivate')}
          triggerVariant="ghost"
          title={t('deactivateTitle', { name: user.fullName })}
          description={t('deactivateBody')}
          label={t('reason')}
          confirm={t('deactivate')}
          done={t('deactivated')}
          destructive
          onConfirm={(reason) => accountStatusAction(user.id, 'deactivate', reason)}
        />
      )}
    </div>
  );
}

function EditAccountDialog({ user }: { user: AdminUserDetail }) {
  const t = useTranslations('account.admin');
  const tEnums = useTranslations('enums');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const initial = {
    fullName: user.fullName,
    dateOfBirth: user.dateOfBirth ?? '',
    gender: user.gender ?? '',
    city: user.city ?? '',
    country: user.country ?? '',
    preferredLanguage: user.preferredLanguage,
    timezone: user.timezone,
  };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof initial, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(undefined);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const changed = Object.fromEntries(
      (Object.keys(initial) as (keyof typeof initial)[])
        .filter((key) => draft[key] !== initial[key])
        .map((key) => [key, key === 'gender' && draft[key] === '' ? null : draft[key]]),
    );
    if (Object.keys(changed).length === 0) {
      setOpen(false);
      return;
    }
    startTransition(async () => {
      const result = await updateAccountAction(user.id, changed);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('saved'));
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t('edit')}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('editTitle', { name: user.fullName })}</DialogTitle>
          </DialogHeader>
          <Field id="admin-name" label={t('fullName')}>
            <Input
              id="admin-name"
              dir="auto"
              value={draft.fullName}
              onChange={(e) => set('fullName', e.target.value)}
            />
          </Field>
          <div className="grid gap-md sm:grid-cols-2">
            <Field id="admin-dob" label={t('dateOfBirth')} hint={t('dateOfBirthHint')}>
              <Input
                id="admin-dob"
                type="date"
                value={draft.dateOfBirth}
                onChange={(e) => set('dateOfBirth', e.target.value)}
              />
            </Field>
            <Field id="admin-gender" label={t('gender')}>
              <NativeSelect
                id="admin-gender"
                value={draft.gender}
                onChange={(e) => set('gender', e.target.value)}
              >
                <option value="">{t('unset')}</option>
                <option value="MALE">{tEnums('gender.MALE')}</option>
                <option value="FEMALE">{tEnums('gender.FEMALE')}</option>
              </NativeSelect>
            </Field>
            <Field id="admin-country" label={t('country')} hint={t('countryHint')}>
              <Input
                id="admin-country"
                dir="ltr"
                maxLength={2}
                value={draft.country}
                onChange={(e) => set('country', e.target.value.toUpperCase())}
              />
            </Field>
            <Field id="admin-city" label={t('city')}>
              <Input
                id="admin-city"
                dir="auto"
                value={draft.city}
                onChange={(e) => set('city', e.target.value)}
              />
            </Field>
            <Field id="admin-language" label={t('language')}>
              <NativeSelect
                id="admin-language"
                value={draft.preferredLanguage}
                onChange={(e) => set('preferredLanguage', e.target.value)}
              >
                <option value="en">English</option>
                <option value="ur">اردو</option>
              </NativeSelect>
            </Field>
            <Field id="admin-timezone" label={t('timezone')}>
              <Input
                id="admin-timezone"
                dir="ltr"
                value={draft.timezone}
                onChange={(e) => set('timezone', e.target.value)}
              />
            </Field>
          </div>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
