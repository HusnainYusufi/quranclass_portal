'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { cancelWithdrawalAction } from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

/** Cancels a withdrawal staff have not approved yet; the money returns to the balance. */
export function CancelPayout({ payoutId }: { payoutId: string }) {
  const t = useTranslations('teaching.earnings');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await cancelWithdrawalAction({ payoutId });
          if (!result.ok) toast.error(problem(result.error));
          else toast.success(t('cancelled'));
        })
      }
    >
      {pending ? t('cancelling') : t('cancelPayout')}
    </Button>
  );
}
