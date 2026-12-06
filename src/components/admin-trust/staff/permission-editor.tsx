'use client';

import { LockIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { setRolePermissionsAction } from '@/app/[locale]/admin/staff/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { PermissionInfo } from '@/lib/api/admin-staff';
import { cn } from '@/lib/utils';
import { groupPermissions, SENSITIVE_PERMISSIONS } from './permission-groups';
import { usePermissionLabel } from './use-permission-label';

/** Checkboxes for every permission, grouped by area. Shared by the role editor and role creation. */
export function PermissionChecklist({
  idPrefix,
  permissions,
  value,
  onChange,
  held,
  readOnly,
}: {
  idPrefix: string;
  permissions: PermissionInfo[];
  value: string[];
  /** Omitted when read-only. */
  onChange?: (next: string[]) => void;
  /** Permissions the viewer holds; null for a super admin, who may grant any. */
  held: string[] | null;
  readOnly?: boolean;
}) {
  const t = useTranslations('adminTrust.staff');
  const label = usePermissionLabel();
  const canGrant = (key: string) => held === null || held.includes(key);
  const set = new Set(value);
  const toggle = (key: string, on: boolean) =>
    onChange?.(on ? [...value, key] : value.filter((item) => item !== key));

  return (
    <div className="grid gap-md lg:grid-cols-2">
      {groupPermissions(permissions).map((group) => {
        const editable = group.items.filter((item) => canGrant(item.key));
        const allOn = editable.length > 0 && editable.every((item) => set.has(item.key));
        return (
          <fieldset key={group.key} className="rounded-xl border border-rule bg-paper-raised">
            <legend className="sr-only">{t(`group.${group.key}`)}</legend>
            <div className="flex items-center justify-between gap-sm border-b border-rule px-md py-sm">
              <span aria-hidden="true" className="label-caps text-ink-2">
                {t(`group.${group.key}`)}
              </span>
              {!readOnly && editable.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const keys = editable.map((item) => item.key);
                    onChange?.(
                      allOn
                        ? value.filter((key) => !keys.includes(key))
                        : [...new Set([...value, ...keys])],
                    );
                  }}
                  className="min-h-9 text-body-sm text-green underline-offset-4 hover:underline"
                >
                  {allOn ? t('clearGroup') : t('selectGroup')}
                </button>
              )}
            </div>
            <ul className="divide-y divide-rule">
              {group.items.map((item) => {
                const id = `${idPrefix}-${item.key}`;
                const locked = !canGrant(item.key);
                return (
                  <li key={item.key} className="flex gap-sm px-md py-sm">
                    <Checkbox
                      id={id}
                      checked={set.has(item.key)}
                      disabled={readOnly || locked}
                      onCheckedChange={(next) => toggle(item.key, next === true)}
                      className="mt-1"
                    />
                    <label
                      htmlFor={id}
                      className={cn('min-w-0 flex-1', !readOnly && !locked && 'cursor-pointer')}
                    >
                      <span className="flex flex-wrap items-center gap-x-sm text-body-sm text-ink-1">
                        {label(item.key, item.description)}
                        {SENSITIVE_PERMISSIONS.has(item.key) && (
                          <span className="inline-flex items-center gap-0.5 text-gold-ink">
                            <TriangleAlertIcon aria-hidden="true" className="size-3.5" />
                            <span className="text-[0.75rem]">{t('sensitive')}</span>
                          </span>
                        )}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-sm">
                        <span dir="ltr" className="font-mono text-[0.75rem] text-ink-3">
                          {item.key}
                        </span>
                        {locked && !readOnly && (
                          <span className="inline-flex items-center gap-1 text-[0.75rem] text-gold-ink">
                            <LockIcon aria-hidden="true" className="size-3" />
                            {t('notHeld')}
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
    </div>
  );
}

/** Edits a role's permissions with a sticky save bar showing what changes. */
export function PermissionEditor({
  roleKey,
  permissions,
  initial,
  held,
  userCount,
}: {
  roleKey: string;
  permissions: PermissionInfo[];
  initial: string[];
  held: string[] | null;
  userCount: number;
}) {
  const t = useTranslations('adminTrust.staff');
  const tCommon = useTranslations('adminTrust.common');
  const problem = useProblemMessage();
  const uid = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const added = value.filter((key) => !initial.includes(key)).length;
  const removed = initial.filter((key) => !value.includes(key)).length;
  const dirty = added + removed > 0;

  const save = () => {
    setError(undefined);
    startTransition(async () => {
      const result = await setRolePermissionsAction({ key: roleKey, permissions: value });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('permissionsSaved'));
    });
  };

  return (
    <div className="space-y-md pb-24">
      <PermissionChecklist
        idPrefix={uid}
        permissions={permissions}
        value={value}
        onChange={setValue}
        held={held}
      />
      <div
        className={cn(
          'sticky bottom-md z-10 flex flex-wrap items-center justify-between gap-sm rounded-2xl border border-rule bg-paper-raised/95 p-sm ps-md shadow-lg backdrop-blur transition-opacity duration-[250ms]',
          !dirty && !error && 'pointer-events-none opacity-0',
        )}
        aria-hidden={!dirty && !error}
      >
        <p aria-live="polite" className="text-body-sm text-ink-2">
          {error ? (
            <span role="alert" className="text-danger">
              {error}
            </span>
          ) : (
            <>
              {t('changeSummary', { added, removed })}
              {userCount > 0 && (
                <span className="text-ink-3"> · {t('affects', { count: userCount })}</span>
              )}
            </>
          )}
        </p>
        <div className="flex gap-xs">
          <Button
            type="button"
            variant="ghost"
            disabled={!dirty || pending}
            onClick={() => setValue(initial)}
          >
            {t('reset')}
          </Button>
          <Button type="button" disabled={!dirty || pending} onClick={save}>
            {pending ? tCommon('working') : t('savePermissions')}
          </Button>
        </div>
      </div>
    </div>
  );
}
