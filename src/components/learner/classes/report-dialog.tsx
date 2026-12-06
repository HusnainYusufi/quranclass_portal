'use client';

import { FlagIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { reportClassAction } from '@/app/[locale]/app/(learner)/classes/actions';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { useRouter } from '@/i18n/navigation';
import { REPORT_CATEGORIES, type ReportCategory } from '@/lib/api/bookings-shared';

/**
 * Reports a problem with one class. It becomes a support ticket the learner
 * can follow; child-safety reports go to the top of the queue.
 */
export function ReportDialog({ sessionId }: { sessionId: string }) {
  const t = useTranslations('learner.report');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ReportCategory | ''>('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!category || details.trim().length < 10) {
      setError(t('required'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await reportClassAction({ sessionId, category, details: details.trim() });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setOpen(false);
      toast.success(t('sent', { number: result.data.number }));
      router.push(`/app/support/${result.data.ticketId}`);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <FlagIcon aria-hidden="true" />
          {t('open')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={submit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('body')}</DialogDescription>
          </DialogHeader>
          <Field id={`${id}-category`} label={t('category')}>
            <NativeSelect
              id={`${id}-category`}
              value={category}
              onChange={(event) => setCategory(event.target.value as ReportCategory | '')}
            >
              <option value="">{t('choose')}</option>
              {REPORT_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {t(`categories.${option}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {category === 'CHILD_SAFETY' && (
            <p className="rounded-md bg-danger/8 p-sm text-body-sm text-ink-1">{t('safety')}</p>
          )}
          <Field id={`${id}-details`} label={t('details')} hint={t('detailsHint')}>
            <Textarea
              id={`${id}-details`}
              rows={5}
              maxLength={4000}
              dir="auto"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t('sending') : t('submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
