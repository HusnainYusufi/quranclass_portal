'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useProblemMessage } from '@/components/forms/use-problem-message';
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
import type { ActionResult } from '@/lib/api/errors';
import { cn } from '@/lib/utils';

export interface ActionDialogProps {
  trigger: ReactNode;
  triggerVariant?: ButtonProps['variant'];
  triggerSize?: ButtonProps['size'];
  triggerLabel?: string;
  title: string;
  description?: ReactNode;
  confirm: string;
  done: string;
  destructive?: boolean;
  wide?: boolean;
  /**
   * Validates the fields and calls the Server Action. Return null when local
   * validation failed; the form shows its own field errors.
   */
  onSubmit: () => Promise<ActionResult<unknown>> | null;
  /** Called after success, for example to reset the fields. */
  onDone?: () => void;
  children?: ReactNode;
}

/**
 * A dialog that runs one staff action: optional fields, a confirm button,
 * the API's problem message on failure and a toast on success.
 */
export function ActionDialog({
  trigger,
  triggerVariant = 'outline',
  triggerSize,
  triggerLabel,
  title,
  description,
  confirm,
  done,
  destructive,
  wide,
  onSubmit,
  onDone,
  children,
}: ActionDialogProps) {
  const tCommon = useTranslations('common');
  const tOps = useTranslations('adminOps.common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const call = onSubmit();
    if (!call) return;
    setError(undefined);
    startTransition(async () => {
      const result = await call;
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(done);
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
        <Button variant={triggerVariant} size={triggerSize} aria-label={triggerLabel}>
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent
        closeLabel={tCommon('close')}
        className={cn('max-h-[90svh] overflow-y-auto', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}
      >
        <form onSubmit={submit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children}
          {error && (
            <p
              role="alert"
              className="rounded-md bg-danger/10 px-sm py-xs text-body-sm text-danger"
            >
              {error}
            </p>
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
              {pending ? tOps('saving') : confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
