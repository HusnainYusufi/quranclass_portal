'use client';

import { CheckCheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { approveBatchAction } from '@/app/[locale]/admin/payouts/finance-actions';
import { ActionDialog } from './action-dialog';

/** Approves every requested withdrawal of one settlement cycle at once (PRD §9). */
export function ApproveBatchDialog({ cycleKey, count }: { cycleKey: string; count: number }) {
  const t = useTranslations('finance.payouts.batch');
  const [summary, setSummary] = useState<{ approved: number; skipped: number }>();
  return (
    <ActionDialog
      trigger={
        <>
          <CheckCheckIcon aria-hidden="true" />
          {t('trigger', { cycle: cycleKey })}
        </>
      }
      triggerVariant="default"
      title={t('title', { cycle: cycleKey })}
      description={t('description', { count })}
      confirm={t('confirm')}
      done={t('done')}
      onDone={() => {
        if (summary && summary.skipped > 0) toast.info(t('skipped', { count: summary.skipped }));
      }}
      onSubmit={() =>
        approveBatchAction({ cycleKey }).then((result) => {
          if (result.ok) setSummary(result.data);
          return result;
        })
      }
    />
  );
}
