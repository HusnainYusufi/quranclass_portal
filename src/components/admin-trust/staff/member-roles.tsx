'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { setStaffRolesAction } from '@/app/[locale]/admin/staff/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { RoleChecklist, type RoleOption } from './role-checklist';

/** Edits one member's roles. Saving replaces the whole set, so the diff is shown first. */
export function MemberRoles({
  memberId,
  roles,
  initial,
  disabled,
}: {
  memberId: string;
  roles: RoleOption[];
  initial: string[];
  disabled?: boolean;
}) {
  const t = useTranslations('adminTrust.staff');
  const tCommon = useTranslations('adminTrust.common');
  const problem = useProblemMessage();
  const uid = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const added = value.filter((key) => !initial.includes(key));
  const removed = initial.filter((key) => !value.includes(key));
  const dirty = added.length + removed.length > 0;
  const nameOf = (key: string) => roles.find((role) => role.key === key)?.name ?? key;

  const save = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await setStaffRolesAction({ id: memberId, roles: value });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('rolesSaved'));
    });
  };

  return (
    <div className="space-y-sm">
      <RoleChecklist
        idPrefix={uid}
        roles={roles}
        value={value}
        onChange={setValue}
        disabled={disabled || pending}
      />
      {value.length === 0 && <p className="text-body-sm text-gold-ink">{t('noRolesWarning')}</p>}
      {dirty && (
        <p aria-live="polite" className="text-body-sm text-ink-2">
          {added.length > 0 && t('adding', { roles: added.map(nameOf).join(', ') })}{' '}
          {removed.length > 0 && t('removing', { roles: removed.map(nameOf).join(', ') })}
        </p>
      )}
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-xs">
        <Button
          type="button"
          variant="ghost"
          disabled={!dirty || pending}
          onClick={() => setValue(initial)}
        >
          {t('reset')}
        </Button>
        <Button type="button" disabled={!dirty || pending} onClick={save}>
          {pending ? tCommon('working') : t('saveRoles')}
        </Button>
      </div>
    </div>
  );
}
