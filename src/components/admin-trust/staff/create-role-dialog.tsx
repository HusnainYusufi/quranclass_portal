'use client';

import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { createRoleAction } from '@/app/[locale]/admin/staff/actions';
import { FormDialog } from '@/components/admin-trust/form-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';
import type { PermissionInfo } from '@/lib/api/admin-staff';
import { PermissionChecklist } from './permission-editor';

const KEY = /^[a-z][a-z0-9_]{2,40}$/;

function toKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, 41);
}

/** Create a staff role. Its key is permanent; the name and permissions can change later. */
export function CreateRoleDialog({
  permissions,
  held,
}: {
  permissions: PermissionInfo[];
  held: string[] | null;
}) {
  const t = useTranslations('adminTrust.staff');
  const problem = useProblemMessage();
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ name?: string; key?: string }>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setName('');
    setKey('');
    setKeyTouched(false);
    setDescription('');
    setPicked([]);
    setErrors({});
    setError(undefined);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = {
      name: name.trim().length >= 2 ? undefined : t('nameInvalid'),
      key: KEY.test(key) ? undefined : t('keyInvalid'),
    };
    setErrors(next);
    if (next.name || next.key) return;
    setError(undefined);
    startTransition(async () => {
      const result = await createRoleAction({
        key,
        name: name.trim(),
        description: description.trim() || undefined,
        permissions: picked,
      });
      if (!result.ok) {
        if (result.error.code === 'role-exists') setErrors({ key: problem(result.error) });
        else setError(problem(result.error));
        return;
      }
      toast.success(t('roleCreated'));
      setOpen(false);
      reset();
      router.push(`/admin/staff/roles/${result.data.key}`);
    });
  };

  return (
    <FormDialog
      trigger={
        <Button>
          <PlusIcon aria-hidden="true" />
          {t('newRole')}
        </Button>
      }
      title={t('newRoleTitle')}
      description={t('newRoleDescription')}
      onSubmit={onSubmit}
      pending={pending}
      open={open}
      setOpen={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
      error={error}
      isNew
      className="sm:max-w-4xl"
    >
      <div className="grid gap-md sm:grid-cols-2">
        <Field id={`${uid}-name`} label={t('roleName')} error={errors.name}>
          <Input
            id={`${uid}-name`}
            dir="auto"
            maxLength={80}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (!keyTouched) setKey(toKey(event.target.value));
            }}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy(`${uid}-name`, { error: errors.name })}
          />
        </Field>
        <Field id={`${uid}-key`} label={t('roleKey')} hint={t('roleKeyHint')} error={errors.key}>
          <Input
            id={`${uid}-key`}
            dir="ltr"
            className="font-mono"
            maxLength={41}
            value={key}
            onChange={(event) => {
              setKeyTouched(true);
              setKey(event.target.value.toLowerCase());
            }}
            aria-invalid={errors.key ? true : undefined}
            aria-describedby={describedBy(`${uid}-key`, {
              error: errors.key,
              hint: t('roleKeyHint'),
            })}
          />
        </Field>
      </div>
      <Field id={`${uid}-description`} label={t('roleDescription')} optionalLabel={t('optional')}>
        <Textarea
          id={`${uid}-description`}
          dir="auto"
          rows={2}
          maxLength={300}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <fieldset className="space-y-sm">
        <legend className="text-body-sm text-ink-2">{t('permissions')}</legend>
        <div className="max-h-[50vh] overflow-y-auto">
          <PermissionChecklist
            idPrefix={`${uid}-perm`}
            permissions={permissions}
            value={picked}
            onChange={setPicked}
            held={held}
          />
        </div>
      </fieldset>
    </FormDialog>
  );
}
