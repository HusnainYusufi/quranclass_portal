'use client';

import { ShieldCheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { verifyAuditChainAction } from '@/app/[locale]/admin/audit/security/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

/** Runs a full audit-chain check now. Read-only, so no confirm step. */
export function AuditVerifyButton() {
  const t = useTranslations('adminTrust.security');
  const tCommon = useTranslations('adminTrust.common');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await verifyAuditChainAction();
          if (!result.ok) {
            toast.error(problem(result.error));
            return;
          }
          const check = result.data.lastCheck;
          if (check?.ok) toast.success(t('verifiedOk'));
          else toast.error(t('verifiedBroken'));
        })
      }
    >
      <ShieldCheckIcon aria-hidden="true" />
      {pending ? tCommon('working') : t('verifyNow')}
    </Button>
  );
}
