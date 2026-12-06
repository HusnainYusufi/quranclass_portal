'use client';

import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import { setChannelAction } from '@/app/[locale]/app/(account)/notifications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Switch } from '@/components/ui/switch';

/** Turns one delivery channel on or off, optimistically. */
export function ChannelSwitch({
  channel,
  enabled,
  label,
}: {
  channel: 'EMAIL' | 'SMS' | 'PUSH' | 'WHATSAPP';
  enabled: boolean;
  label: string;
}) {
  const t = useTranslations('learner.prefs');
  const problem = useProblemMessage();
  const [value, setValue] = useOptimistic(enabled);
  const [pending, startTransition] = useTransition();
  return (
    <Switch
      checked={value}
      disabled={pending}
      aria-label={label}
      className="shrink-0"
      onCheckedChange={(next) =>
        startTransition(async () => {
          setValue(next);
          const result = await setChannelAction({ channel, enabled: next });
          if (!result.ok) toast.error(problem(result.error));
          else toast.success(t('saved'));
        })
      }
    />
  );
}
