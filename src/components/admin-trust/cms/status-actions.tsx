'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { pageStatusAction, postStatusAction } from '@/app/[locale]/admin/cms/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { ContentStatus, PublishAction } from '@/lib/api/admin-cms';

/** Publish, unpublish (back to draft) or archive a page or post. */
export function StatusActions({
  kind,
  id,
  status,
}: {
  kind: 'page' | 'post';
  id: string;
  status: ContentStatus;
}) {
  const t = useTranslations('adminTrust.cms');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const run = kind === 'page' ? pageStatusAction : postStatusAction;

  const change = (action: PublishAction, done: string) =>
    startTransition(async () => {
      const result = await run({ id, action });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      toast.success(done);
    });

  return (
    <div className="flex flex-wrap gap-xs">
      {status !== 'PUBLISHED' && (
        <Button disabled={pending} onClick={() => change('publish', t('published'))}>
          {t('publish')}
        </Button>
      )}
      {status === 'PUBLISHED' && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => change('unpublish', t('unpublished'))}
        >
          {t('unpublish')}
        </Button>
      )}
      {status !== 'ARCHIVED' && (
        <ActionDialog
          trigger={t('archive')}
          triggerVariant="ghost"
          title={t('archiveTitle')}
          description={t('archiveDescription')}
          confirm={t('archive')}
          done={t('archived')}
          onConfirm={() => run({ id, action: 'archive' })}
        />
      )}
    </div>
  );
}
