'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { setEditionStatusAction } from '@/app/[locale]/admin/curriculum/lms-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { MushafEdition } from '@/lib/api/lms-shared';
import { ReasonDialog } from './reason-dialog';

/** Verify an imported edition for learners (academic review), or withdraw it. */
export function EditionActions({
  edition,
  canVerify,
}: {
  edition: Pick<MushafEdition, 'id' | 'name' | 'status'>;
  canVerify: boolean;
}) {
  const t = useTranslations('lms.admin.mushaf');
  const problem = useProblemMessage();
  const run = async (action: 'verify' | 'withdraw', notes: string) => {
    const result = await setEditionStatusAction({
      editionId: edition.id,
      action,
      notes: notes || null,
    });
    if (!result.ok) return problem(result.error);
    toast.success(action === 'verify' ? t('verified') : t('withdrawn'));
    return null;
  };
  return (
    <div className="flex flex-wrap justify-end gap-xs">
      {canVerify && edition.status !== 'VERIFIED' && (
        <ReasonDialog
          trigger={<Button size="sm">{t('verify')}</Button>}
          title={t('verifyTitle', { name: edition.name })}
          description={t('verifyBody')}
          label={t('notes')}
          optionalLabel={t('optional')}
          submitLabel={t('verifyConfirm')}
          pendingLabel={t('saving')}
          closeLabel={t('close')}
          onSubmit={(notes) => run('verify', notes)}
        />
      )}
      {edition.status !== 'WITHDRAWN' && (
        <ReasonDialog
          trigger={
            <Button size="sm" variant="outline">
              {t('withdraw')}
            </Button>
          }
          title={t('withdrawTitle', { name: edition.name })}
          description={t('withdrawBody')}
          label={t('reason')}
          requiredMessage={t('reasonRequired')}
          submitLabel={t('withdrawConfirm')}
          pendingLabel={t('saving')}
          closeLabel={t('close')}
          onSubmit={(notes) => run('withdraw', notes)}
        />
      )}
    </div>
  );
}
