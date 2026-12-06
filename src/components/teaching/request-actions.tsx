'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { acceptRequestAction, declineRequestAction } from '@/app/[locale]/app/ustad/actions';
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
import { Textarea } from '@/components/ui/textarea';

/** Accept, or decline with a reason the family will read. */
export function RequestActions({
  requestId,
  studentName,
}: {
  requestId: string;
  studentName: string;
}) {
  const t = useTranslations('teaching.requests');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [accepting, startAccept] = useTransition();
  const [declining, startDecline] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const accept = () =>
    startAccept(async () => {
      const result = await acceptRequestAction({ requestId });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      toast.success(t('accepted', { name: studentName }));
    });

  const decline = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError(t('reasonTooShort'));
      return;
    }
    startDecline(async () => {
      const result = await declineRequestAction({ requestId, reason: reason.trim() });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('declined'));
      setOpen(false);
    });
  };

  return (
    <div className="flex flex-wrap gap-sm">
      <Button onClick={accept} disabled={accepting || declining}>
        {accepting ? t('accepting') : t('accept')}
      </Button>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={accepting || declining}>
        {t('decline')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
          <form onSubmit={decline} noValidate className="space-y-md">
            <DialogHeader>
              <DialogTitle>{t('declineTitle', { name: studentName })}</DialogTitle>
              <DialogDescription>{t('declineBody')}</DialogDescription>
            </DialogHeader>
            <Field id={`decline-${requestId}`} label={t('reason')} error={error}>
              <Textarea
                id={`decline-${requestId}`}
                dir="auto"
                rows={4}
                maxLength={1000}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError(undefined);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy(`decline-${requestId}`, { error })}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={declining}>
                {declining ? t('declining') : t('confirmDecline')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
