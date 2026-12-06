'use client';

import { UserPlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { inviteStaffAction } from '@/app/[locale]/admin/staff/actions';
import { FormDialog } from '@/components/admin-trust/form-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter } from '@/i18n/navigation';
import { RoleChecklist, type RoleOption } from './role-checklist';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Invite a staff member: Keycloak emails them to set a password and an authenticator app. */
export function InviteDialog({ roles }: { roles: RoleOption[] }) {
  const t = useTranslations('adminTrust.staff');
  const problem = useProblemMessage();
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ email?: string; fullName?: string; roles?: string }>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setEmail('');
    setFullName('');
    setPicked([]);
    setErrors({});
    setError(undefined);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = {
      email: EMAIL.test(email.trim()) ? undefined : t('emailInvalid'),
      fullName: fullName.trim().length >= 2 ? undefined : t('nameInvalid'),
      roles: picked.length > 0 ? undefined : t('rolesRequired'),
    };
    setErrors(next);
    if (next.email || next.fullName || next.roles) return;
    setError(undefined);
    startTransition(async () => {
      const result = await inviteStaffAction({
        email: email.trim(),
        fullName: fullName.trim(),
        roles: picked,
      });
      if (!result.ok) {
        if (result.error.code === 'email-in-use') setErrors({ email: problem(result.error) });
        else setError(problem(result.error));
        return;
      }
      if (result.data.setupEmailSent) toast.success(t('invited'));
      else toast.warning(t('invitedNoEmail'), { duration: 10_000 });
      setOpen(false);
      reset();
      router.push(`/admin/staff/${result.data.id}`);
    });
  };

  return (
    <FormDialog
      trigger={
        <Button>
          <UserPlusIcon aria-hidden="true" />
          {t('invite')}
        </Button>
      }
      title={t('inviteTitle')}
      description={t('inviteDescription')}
      onSubmit={onSubmit}
      pending={pending}
      open={open}
      setOpen={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
      error={error}
      isNew
      submitLabel={t('sendInvite')}
    >
      <div className="grid gap-md sm:grid-cols-2">
        <Field id={`${uid}-name`} label={t('fullName')} error={errors.fullName}>
          <Input
            id={`${uid}-name`}
            dir="auto"
            autoComplete="off"
            maxLength={120}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={describedBy(`${uid}-name`, { error: errors.fullName })}
          />
        </Field>
        <Field id={`${uid}-email`} label={t('email')} error={errors.email}>
          <Input
            id={`${uid}-email`}
            type="email"
            dir="ltr"
            autoComplete="off"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy(`${uid}-email`, { error: errors.email })}
          />
        </Field>
      </div>
      <fieldset className="space-y-sm">
        <legend className="text-body-sm text-ink-2">{t('roles')}</legend>
        <div className="max-h-72 overflow-y-auto">
          <RoleChecklist
            idPrefix={`${uid}-role`}
            roles={roles}
            value={picked}
            onChange={setPicked}
          />
        </div>
        {errors.roles && <p className="text-body-sm text-danger">{errors.roles}</p>}
      </fieldset>
    </FormDialog>
  );
}
