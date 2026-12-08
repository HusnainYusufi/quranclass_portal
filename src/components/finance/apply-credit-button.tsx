'use client';

import { WalletIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { applyCreditAction } from '@/app/[locale]/app/(learner)/invoices/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

/** Uses the payer's class credit on this invoice (PRD §20). */
export function ApplyCreditButton({
  invoiceId,
  label,
}: {
  invoiceId: string;
  /** "Use Rs 2,000 of class credit". */
  label: string;
}) {
  const t = useTranslations('finance.credits');
  const problem = useProblemMessage();
  const [key] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await applyCreditAction({ invoiceId, idempotencyKey: key });
          if (result.ok) toast.success(t('applied'));
          else toast.error(problem(result.error));
        })
      }
    >
      <WalletIcon aria-hidden="true" />
      {pending ? t('applying') : label}
    </Button>
  );
}
