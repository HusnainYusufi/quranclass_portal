'use client';

import { useTranslations } from 'next-intl';
import { useId, useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import { autoRenewAction } from '@/app/[locale]/app/(learner)/bookings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Switch } from '@/components/ui/switch';

/** Monthly bookings renew each period unless the payer turns this off. */
export function AutoRenewSwitch({ bookingId, enabled }: { bookingId: string; enabled: boolean }) {
  const t = useTranslations('learner.booking');
  const problem = useProblemMessage();
  const id = useId();
  const [value, setValue] = useOptimistic(enabled);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-start justify-between gap-md">
      <div className="space-y-0.5">
        <label htmlFor={id} className="text-body-sm font-medium text-ink-1">
          {t('autoRenew')}
        </label>
        <p id={`${id}-hint`} className="text-body-sm text-ink-3">
          {value ? t('autoRenewOn') : t('autoRenewOff')}
        </p>
      </div>
      <Switch
        id={id}
        checked={value}
        disabled={pending}
        aria-describedby={`${id}-hint`}
        onCheckedChange={(next) =>
          startTransition(async () => {
            setValue(next);
            const result = await autoRenewAction({ bookingId, enabled: next });
            if (!result.ok) toast.error(problem(result.error));
            else toast.success(next ? t('autoRenewSaved') : t('autoRenewStopped'));
          })
        }
        className="mt-1"
      />
    </div>
  );
}
