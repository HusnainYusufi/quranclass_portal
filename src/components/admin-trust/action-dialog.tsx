'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button, type ButtonProps } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import type { ActionResult } from '@/lib/api/errors';

interface ActionDialogProps {
  trigger: ReactNode;
  triggerVariant?: ButtonProps['variant'];
  triggerSize?: ButtonProps['size'];
  title: string;
  description: string;
  confirm: string;
  done: string;
  destructive?: boolean;
  /** Ask for a written reason; omitted for plain confirmations. */
  text?: {
    label: string;
    hint?: string;
    /** Characters required; the API sets 3 for most reasons, 10 for observation and ending a class. */
    minLength: number;
    maxLength: number;
    /** May be left empty (for example an optional review note). */
    optional?: boolean;
  };
  /** Extra content inside the dialog, above the field (a warning, a summary). */
  children?: ReactNode;
  onConfirm: (text: string) => Promise<ActionResult<unknown>>;
  onDone?: () => void;
}

/** A confirm step, optionally asking why. Used for every consequential staff action. */
export function ActionDialog({
  trigger,
  triggerVariant = 'outline',
  triggerSize,
  title,
  description,
  confirm,
  done,
  destructive,
  text,
  children,
  onConfirm,
  onDone,
}: ActionDialogProps) {
  const t = useTranslations('adminTrust.common');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (text && !(text.optional && trimmed === '') && trimmed.length < text.minLength) {
      setError(t('tooShort', { min: text.minLength }));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await onConfirm(trimmed);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(done);
      setValue('');
      setOpen(false);
      onDone?.();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize}>
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
          {text ? (
            <Field
              id="action-text"
              label={text.label}
              hint={text.hint}
              error={error}
              optionalLabel={text.optional ? tCommon('optional') : undefined}
            >
              <Textarea
                id="action-text"
                dir="auto"
                rows={4}
                maxLength={text.maxLength}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setError(undefined);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy('action-text', { error, hint: text.hint })}
              />
            </Field>
          ) : (
            error && (
              <p role="alert" className="text-body-sm text-danger">
                {error}
              </p>
            )
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button
              type="submit"
              variant={destructive ? 'destructive' : 'default'}
              disabled={pending}
            >
              {pending ? t('working') : confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
