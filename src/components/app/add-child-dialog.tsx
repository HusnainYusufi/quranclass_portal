'use client';

import { PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { addChildAction } from '@/app/[locale]/app/parent/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { GENDERS, LEARNER_LEVELS, SPECIALIZATIONS } from '@/lib/api/types';

interface ChildDraft {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  learningObjective: string;
  currentLevel: string;
  acceptMonitoring: boolean;
}

const EMPTY: ChildDraft = {
  fullName: '',
  dateOfBirth: '',
  gender: '',
  learningObjective: '',
  currentLevel: '',
  acceptMonitoring: false,
};

/** Parents add each child (PRD §5); the API validates and stores them. */
export function AddChildDialog() {
  const t = useTranslations('app.parent');
  const tEnums = useTranslations('enums');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ChildDraft>(EMPTY);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof ChildDraft>(key: K, value: ChildDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(undefined);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const complete =
      draft.fullName.trim() &&
      draft.dateOfBirth &&
      draft.gender &&
      draft.learningObjective &&
      draft.currentLevel &&
      draft.acceptMonitoring;
    if (!complete) {
      setError(t('errorRequired'));
      return;
    }
    startTransition(async () => {
      const result = await addChildAction(draft);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('added', { name: result.data.fullName }));
      setDraft(EMPTY);
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon aria-hidden="true" />
          {t('addChild')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>{t('dialogDescription')}</DialogDescription>
          </DialogHeader>
          <Field id="child-name" label={t('fullName')}>
            <Input
              id="child-name"
              autoComplete="off"
              value={draft.fullName}
              onChange={(e) => set('fullName', e.target.value)}
            />
          </Field>
          <div className="grid gap-md sm:grid-cols-2">
            <Field id="child-dob" label={t('dateOfBirth')}>
              <Input
                id="child-dob"
                type="date"
                value={draft.dateOfBirth}
                onChange={(e) => set('dateOfBirth', e.target.value)}
              />
            </Field>
            <Field id="child-gender" label={t('gender')}>
              <Select value={draft.gender} onValueChange={(v) => set('gender', v)}>
                <SelectTrigger id="child-gender" className="h-11 w-full">
                  <SelectValue placeholder={t('choose')} />
                </SelectTrigger>
                <SelectContent>
                  {GENDERS.map((g) => (
                    <SelectItem key={g} value={g}>
                      {tEnums(`gender.${g}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="child-objective" label={t('objective')}>
              <Select
                value={draft.learningObjective}
                onValueChange={(v) => set('learningObjective', v)}
              >
                <SelectTrigger id="child-objective" className="h-11 w-full">
                  <SelectValue placeholder={t('choose')} />
                </SelectTrigger>
                <SelectContent>
                  {SPECIALIZATIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {tEnums(`specialization.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="child-level" label={t('level')}>
              <Select value={draft.currentLevel} onValueChange={(v) => set('currentLevel', v)}>
                <SelectTrigger id="child-level" className="h-11 w-full">
                  <SelectValue placeholder={t('choose')} />
                </SelectTrigger>
                <SelectContent>
                  {LEARNER_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {tEnums(`level.${level}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="flex gap-sm">
            <Checkbox
              id="child-monitoring"
              checked={draft.acceptMonitoring}
              onCheckedChange={(checked) => set('acceptMonitoring', checked === true)}
              className="mt-1.5 size-5"
              aria-describedby={describedBy('child-form', { error })}
            />
            <label htmlFor="child-monitoring" className="text-body-sm text-ink-1">
              {t('monitoring')}
            </label>
          </div>
          {error && (
            <p id="child-form-error" role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t('submitting') : t('submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
