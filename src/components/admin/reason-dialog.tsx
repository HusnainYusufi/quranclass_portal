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

interface ReasonDialogProps {
  trigger: ReactNode;
  triggerVariant?: ButtonProps['variant'];
  triggerSize?: ButtonProps['size'];
  title: string;
  description: string;
  label: string;
  confirm: string;
  done: string;
  destructive?: boolean;
  /** Notes such as a document review note may be empty; reasons may not. */
  optional?: boolean;
  onConfirm: (text: string) => Promise<ActionResult<unknown>>;
}

/** A confirm step that asks why: rejections, document requests, suspensions, cancellations. */
export function ReasonDialog({
  trigger,
  triggerVariant = 'outline',
  triggerSize,
  title,
  description,
  label,
  confirm,
  done,
  destructive,
  optional,
  onConfirm,
}: ReasonDialogProps) {
  const t = useTranslations('review.dialog');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = text.trim();
    if (!optional && value.length < 3) {
      setError(t('errorReason'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await onConfirm(value);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(done);
      setText('');
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
          <Field
            id="reason-text"
            label={label}
            error={error}
            optionalLabel={optional ? tCommon('optional') : undefined}
          >
            <Textarea
              id="reason-text"
              dir="auto"
              rows={4}
              maxLength={1000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy('reason-text', { error })}
            />
          </Field>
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
