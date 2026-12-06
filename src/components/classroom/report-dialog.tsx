'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { reportClassAction } from '@/app/[locale]/classroom/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

const CATEGORIES = [
  'CHILD_SAFETY',
  'TEACHER_COMPLAINT',
  'STUDENT_COMPLAINT',
  'TECHNICAL',
  'GENERAL',
] as const;

/** The report button: opens a support ticket about this class; child safety is urgent. */
export function ReportDialog({
  sessionId,
  open,
  onOpenChange,
}: {
  sessionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('classroom.report');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('TECHNICAL');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (details.trim().length < 10) {
      setError(t('tooShort'));
      return;
    }
    startTransition(async () => {
      const result = await reportClassAction({ sessionId, category, details: details.trim() });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('sent', { number: result.data.number }));
      setDetails('');
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          <Field id="report-category" label={t('category')}>
            <NativeSelect
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}
            >
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {t(`categories.${value}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {category === 'CHILD_SAFETY' && (
            <p className="rounded-lg bg-danger/10 p-sm text-body-sm text-ink-1">{t('urgent')}</p>
          )}
          <Field id="report-details" label={t('details')} error={error}>
            <Textarea
              id="report-details"
              dir="auto"
              rows={5}
              maxLength={4000}
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy('report-details', { error })}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t('sending') : t('send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
