'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { acceptAgreementAction } from '@/app/[locale]/app/(learner)/bookings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/** The payer reads the terms and accepts them; IP and device are recorded by the API. */
export function AcceptAgreement({ bookingId }: { bookingId: string }) {
  const t = useTranslations('learner.agreement');
  const problem = useProblemMessage();
  const id = useId();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-sm">
      <div className="flex gap-sm">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(value) => setChecked(value === true)}
          className="mt-1 size-5"
        />
        <label htmlFor={id} className="text-body-sm text-ink-1">
          {t('confirm')}
        </label>
      </div>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <Button
        disabled={!checked || pending}
        onClick={() =>
          startTransition(async () => {
            const result = await acceptAgreementAction(bookingId);
            if (!result.ok) {
              setError(problem(result.error));
              return;
            }
            toast.success(t('accepted'));
          })
        }
      >
        {pending ? t('accepting') : t('accept')}
      </Button>
    </div>
  );
}
