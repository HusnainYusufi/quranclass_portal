'use client';

import { useTranslations } from 'next-intl';
import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

/** A dialog holding a small form: title, fields, an error line and cancel or submit. */
export function FormDialog({
  trigger,
  title,
  description,
  children,
  onSubmit,
  pending,
  open,
  setOpen,
  error,
  isNew,
  submitLabel,
  className,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  error?: string;
  isNew: boolean;
  /** Overrides the default Create or Save label. */
  submitLabel?: string;
  className?: string;
}) {
  const tCommon = useTranslations('common');
  const t = useTranslations('adminTrust.common');
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className={cn('sm:max-w-xl', className)}>
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t('working') : (submitLabel ?? (isNew ? t('create') : t('save')))}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
