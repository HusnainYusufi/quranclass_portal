'use client';

import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import { toggleActiveAction } from '@/app/[locale]/admin/catalog/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Switch } from '@/components/ui/switch';

/** On/off for a package, payment account, coupon or commission rule. */
export function ActiveToggle({
  kind,
  id,
  active,
  name,
}: {
  kind: 'package' | 'account' | 'coupon' | 'rule';
  id: string;
  active: boolean;
  name: string;
}) {
  const t = useTranslations('adminOps.common');
  const problem = useProblemMessage();
  const [optimistic, setOptimistic] = useOptimistic(active);
  const [pending, startTransition] = useTransition();

  return (
    <span className="inline-flex min-h-11 items-center gap-sm">
      <Switch
        checked={optimistic}
        disabled={pending}
        aria-label={t('toggleActive', { name })}
        onCheckedChange={(next) => {
          startTransition(async () => {
            setOptimistic(next);
            const result = await toggleActiveAction({ kind, id, active: next });
            if (!result.ok) {
              toast.error(problem(result.error));
              return;
            }
            toast.success(next ? t('turnedOn', { name }) : t('turnedOff', { name }));
          });
        }}
      />
      <span className="text-body-sm text-ink-2">{optimistic ? t('active') : t('inactive')}</span>
    </span>
  );
}
