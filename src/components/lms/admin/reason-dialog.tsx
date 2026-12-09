'use client';

import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

/**
 * A confirm step that asks for a short reason or note. `onSubmit` returns a
 * translated problem to show, or null when the change went through.
 */
export function ReasonDialog({
  trigger,
  title,
  description,
  label,
  submitLabel,
  pendingLabel,
  closeLabel,
  requiredMessage,
  optionalLabel,
  onSubmit,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  label: string;
  submitLabel: string;
  pendingLabel: string;
  closeLabel: string;
  /** Shown when the text is shorter than three characters; omit to make it optional. */
  requiredMessage?: string;
  optionalLabel?: string;
  onSubmit: (text: string) => Promise<string | null>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requiredMessage && text.trim().length < 3) {
      setError(requiredMessage);
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const problem = await onSubmit(text.trim());
      if (problem) {
        setError(problem);
        return;
      }
      setOpen(false);
      setText('');
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={closeLabel} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-md">
          <Field
            id={id}
            label={label}
            error={error}
            optionalLabel={requiredMessage ? undefined : optionalLabel}
          >
            <Textarea
              id={id}
              dir="auto"
              rows={3}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? pendingLabel : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
