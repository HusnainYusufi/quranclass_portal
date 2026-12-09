'use client';

import { ExternalLinkIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { openChangeFileAction } from '@/app/[locale]/admin/ustads/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

/**
 * Opens one uploaded file through a five-minute link. The window opens
 * first, so popup blockers allow it, then follows the link; the API records
 * each opening.
 */
export function ChangeFileLink({
  requestId,
  fileId,
  label,
}: {
  requestId: string;
  fileId: string;
  label: string;
}) {
  const t = useTranslations('lifecycle.changes');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();

  const open = () => {
    const tab = window.open('about:blank', '_blank');
    startTransition(async () => {
      const result = await openChangeFileAction({ id: requestId, fileId });
      if (!result.ok) {
        tab?.close();
        toast.error(problem(result.error));
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = result.data.url;
      } else {
        window.location.assign(result.data.url);
      }
    });
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={open} disabled={pending}>
      <ExternalLinkIcon aria-hidden="true" />
      {pending ? t('opening') : label}
    </Button>
  );
}
