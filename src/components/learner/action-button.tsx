'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type ReactNode } from 'react';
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

interface ActionButtonProps {
  /** A Server Action, usually bound to an id. */
  action: () => Promise<ActionResult<unknown>>;
  children: ReactNode;
  /** Toast after success. */
  done: string;
  /** Ask first: title and one sentence. */
  confirm?: { title: string; body: string; action: string };
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
}

/** One button, one Server Action; problems appear as a toast in the visitor's language. */
export function ActionButton({
  action,
  children,
  done,
  confirm,
  variant = 'outline',
  size,
  className,
}: ActionButtonProps) {
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setOpen(false);
      toast.success(done);
    });

  if (!confirm) {
    return (
      <Button variant={variant} size={size} className={className} disabled={pending} onClick={run}>
        {children}
      </Button>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          {children}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{confirm.title}</DialogTitle>
          <DialogDescription>{confirm.body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {tCommon('cancel')}
          </Button>
          <Button
            variant={variant === 'destructive' ? 'destructive' : 'default'}
            disabled={pending}
            onClick={run}
          >
            {confirm.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
