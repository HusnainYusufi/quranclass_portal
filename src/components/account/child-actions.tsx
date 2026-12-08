'use client';

import { MoreHorizontalIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  setChildArchivedAction,
  unlinkChildAction,
  updateChildAction,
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
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { GUARDIAN_RELATIONS, type GuardianRelation } from '@/lib/api/account-shared';

export interface ChildSummary {
  id: string;
  fullName: string;
  /** Null for a minor who signed up on their own and has not given it. */
  dateOfBirth: string | null;
  gender: 'MALE' | 'FEMALE' | null;
  relation: string;
  hasLogin: boolean;
  archived: boolean;
}

/**
 * A parent's actions on one child (PRD §5): correct details, archive or
 * restore a child without a login, or stop being a guardian. The API applies
 * the rules (open bookings, last guardian) and explains refusals.
 */
export function ChildActions({ child }: { child: ChildSummary }) {
  const t = useTranslations('account.child');
  const problem = useProblemMessage();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState<'archive' | 'unlink' | null>(null);
  const [pending, startTransition] = useTransition();

  const runAction = (action: 'archive' | 'restore' | 'unlink') =>
    startTransition(async () => {
      const result =
        action === 'unlink'
          ? await unlinkChildAction(child.id)
          : await setChildArchivedAction(child.id, action === 'archive');
      setConfirming(null);
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t(`done.${action}`, { name: child.fullName }));
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={t('menu', { name: child.fullName })}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>{t('edit')}</DropdownMenuItem>
          {!child.hasLogin &&
            (child.archived ? (
              <DropdownMenuItem disabled={pending} onSelect={() => runAction('restore')}>
                {t('restore')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setConfirming('archive')}>
                {t('archive')}
              </DropdownMenuItem>
            ))}
          <DropdownMenuItem onSelect={() => setConfirming('unlink')}>
            {t('unlink')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditChildDialog child={child} open={editing} onOpenChange={setEditing} />

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent closeLabel={t('cancel')} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirming && t(`confirm.${confirming}.title`, { name: child.fullName })}
            </DialogTitle>
            <DialogDescription>
              {confirming && t(`confirm.${confirming}.body`, { name: child.fullName })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant={confirming === 'unlink' ? 'destructive' : 'default'}
              disabled={pending}
              onClick={() => confirming && runAction(confirming)}
            >
              {confirming && t(`confirm.${confirming}.action`)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function EditChildDialog({
  child,
  open,
  onOpenChange,
}: {
  child: ChildSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('account.child');
  const tEnums = useTranslations('enums');
  const problem = useProblemMessage();
  const [draft, setDraft] = useState({
    fullName: child.fullName,
    dateOfBirth: child.dateOfBirth ?? '',
    gender: (child.gender ?? '') as 'MALE' | 'FEMALE' | '',
    relation: child.relation as GuardianRelation,
  });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A learner with their own login keeps their own details; only the relation is the parent's.
    const body = child.hasLogin
      ? { relation: draft.relation }
      : {
          ...(draft.fullName.trim() !== child.fullName ? { fullName: draft.fullName.trim() } : {}),
          ...(draft.dateOfBirth && draft.dateOfBirth !== child.dateOfBirth
            ? { dateOfBirth: draft.dateOfBirth }
            : {}),
          ...(draft.gender && draft.gender !== child.gender ? { gender: draft.gender } : {}),
          ...(draft.relation !== child.relation ? { relation: draft.relation } : {}),
        };
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    startTransition(async () => {
      const result = await updateChildAction(child.id, body);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('saved'));
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('cancel')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('editTitle', { name: child.fullName })}</DialogTitle>
            {child.hasLogin && <DialogDescription>{t('ownLogin')}</DialogDescription>}
          </DialogHeader>
          {!child.hasLogin && (
            <>
              <Field id={`child-${child.id}-name`} label={t('fullName')}>
                <Input
                  id={`child-${child.id}-name`}
                  dir="auto"
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                />
              </Field>
              <div className="grid gap-md sm:grid-cols-2">
                <Field id={`child-${child.id}-dob`} label={t('dateOfBirth')}>
                  <Input
                    id={`child-${child.id}-dob`}
                    type="date"
                    value={draft.dateOfBirth}
                    onChange={(e) => setDraft({ ...draft, dateOfBirth: e.target.value })}
                  />
                </Field>
                <Field id={`child-${child.id}-gender`} label={t('gender')}>
                  <NativeSelect
                    id={`child-${child.id}-gender`}
                    value={draft.gender}
                    onChange={(e) =>
                      setDraft({ ...draft, gender: e.target.value as 'MALE' | 'FEMALE' })
                    }
                  >
                    {draft.gender === '' && <option value="" disabled />}
                    <option value="MALE">{tEnums('gender.MALE')}</option>
                    <option value="FEMALE">{tEnums('gender.FEMALE')}</option>
                  </NativeSelect>
                </Field>
              </div>
            </>
          )}
          <Field id={`child-${child.id}-relation`} label={t('relation')}>
            <NativeSelect
              id={`child-${child.id}-relation`}
              value={draft.relation}
              onChange={(e) => setDraft({ ...draft, relation: e.target.value as GuardianRelation })}
            >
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
              {pending ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
