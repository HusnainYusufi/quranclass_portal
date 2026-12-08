'use client';

import { FileTextIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button, type ButtonProps } from '@/components/ui/button';
import type { ActionResult } from '@/lib/api/errors';

/**
 * Opens a stored file (a payout proof) through a short-lived link the API
 * signs on demand, so the link is never in the page and every view is audited.
 */
export function OpenFileButton({
  id,
  action,
  label,
  variant = 'outline',
  size = 'sm',
}: {
  id: string;
  action: (id: string) => Promise<ActionResult<string>>;
  label?: string;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
}) {
  const t = useTranslations('finance.proof');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await action(id);
          if (!result.ok) {
            toast.error(problem(result.error));
            return;
          }
          window.open(result.data, '_blank', 'noopener,noreferrer');
        })
      }
    >
      <FileTextIcon aria-hidden="true" />
      {pending ? t('opening') : (label ?? t('open'))}
    </Button>
  );
}
