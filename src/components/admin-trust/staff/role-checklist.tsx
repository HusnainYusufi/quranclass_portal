'use client';

import { LockIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

/** A staff role as the pickers need it. */
export interface RoleOption {
  key: string;
  name: string;
  description: string | null;
  /** Permissions the role grants; super_admin holds all of them implicitly. */
  permissionCount: number;
  superAdmin: boolean;
  /** False when the viewer lacks some of its permissions (the API refuses escalation). */
  grantable: boolean;
}

/** Checkboxes for staff roles. Roles the viewer cannot grant stay visible but locked. */
export function RoleChecklist({
  idPrefix,
  roles,
  value,
  onChange,
  disabled,
}: {
  idPrefix: string;
  roles: RoleOption[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('adminTrust.staff');
  const toggle = (key: string, on: boolean) =>
    onChange(on ? [...value, key] : value.filter((item) => item !== key));
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule">
      {roles.map((role) => {
        const id = `${idPrefix}-${role.key}`;
        const checked = value.includes(role.key);
        const locked = !role.grantable;
        return (
          <li key={role.key} className={cn('flex gap-sm p-sm', locked && 'bg-paper-sunken/50')}>
            <Checkbox
              id={id}
              checked={checked}
              disabled={disabled || locked}
              onCheckedChange={(next) => toggle(role.key, next === true)}
              className="mt-1"
              aria-describedby={`${id}-hint`}
            />
            <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
              <span className="flex flex-wrap items-center gap-x-sm text-body-sm font-medium text-ink-1">
                {role.name}
                <span dir="ltr" className="font-mono text-[0.75rem] font-normal text-ink-3">
                  {role.key}
                </span>
              </span>
              <span id={`${id}-hint`} className="block text-body-sm text-ink-3">
                {role.superAdmin
                  ? t('superAdminHint')
                  : role.description
                    ? role.description
                    : t('permissionCount', { count: role.permissionCount })}
                {locked && (
                  <span className="mt-0.5 flex items-center gap-1 text-gold-ink">
                    <LockIcon aria-hidden="true" className="size-3.5" />
                    {t(role.superAdmin ? 'superAdminOnly' : 'cannotGrant')}
                  </span>
                )}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
