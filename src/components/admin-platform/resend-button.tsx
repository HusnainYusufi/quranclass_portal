'use client';

import { RotateCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { resendDeliveryAction } from '@/app/[locale]/admin/notifications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

/** Queues one failed or skipped message to be sent again. */
export function ResendButton({ id }: { id: string }) {
  const t = useTranslations('adminPlatform.notifications.delivery');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await resendDeliveryAction({ id });
          if (result.ok) toast.success(t('resent'));
          else toast.error(problem(result.error));
        })
      }
    >
      <RotateCwIcon aria-hidden="true" />
      {t('resend')}
    </Button>
  );
}
