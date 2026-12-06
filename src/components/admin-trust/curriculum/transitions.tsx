'use client';

import { ArchiveIcon, CheckIcon, RotateCcwIcon, SendIcon, Undo2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { transitionCurriculumAction } from '@/app/[locale]/admin/curriculum/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import type { CurriculumStatus } from '@/lib/api/admin-learning';

/** The review workflow: draft, in review, published, archived. Reviewers cannot approve their own work. */
export function CurriculumTransitions({
  id,
  status,
  lessonCount,
}: {
  id: string;
  status: CurriculumStatus;
  lessonCount: number;
}) {
  const t = useTranslations('adminTrust.curriculum');
  const run =
    (action: 'submit' | 'archive' | 'restore' | 'approve' | 'request-changes') => (note: string) =>
      transitionCurriculumAction({ id, action, ...(note ? { note } : {}) });

  if (status === 'DRAFT') {
    return (
      <ActionDialog
        trigger={
          <>
            <SendIcon aria-hidden="true" className="rtl:-scale-x-100" />
            {t('submit')}
          </>
        }
        triggerVariant="default"
        title={t('submitTitle')}
        description={t(lessonCount === 0 ? 'submitEmpty' : 'submitDescription', {
          count: lessonCount,
        })}
        confirm={t('submit')}
        done={t('submitted')}
        onConfirm={run('submit')}
      />
    );
  }
  if (status === 'IN_REVIEW') {
    return (
      <div className="flex flex-wrap gap-xs">
        <ActionDialog
          trigger={
            <>
              <Undo2Icon aria-hidden="true" className="rtl:-scale-x-100" />
              {t('requestChanges')}
            </>
          }
          title={t('requestChangesTitle')}
          description={t('requestChangesDescription')}
          confirm={t('requestChanges')}
          done={t('changesRequested')}
          text={{
            label: t('reviewNote'),
            hint: t('reviewNoteHint'),
            minLength: 3,
            maxLength: 2000,
          }}
          onConfirm={run('request-changes')}
        />
        <ActionDialog
          trigger={
            <>
              <CheckIcon aria-hidden="true" />
              {t('approve')}
            </>
          }
          triggerVariant="default"
          title={t('approveTitle')}
          description={t('approveDescription')}
          confirm={t('approve')}
          done={t('approved')}
          text={{ label: t('reviewNote'), minLength: 3, maxLength: 2000, optional: true }}
          onConfirm={run('approve')}
        />
      </div>
    );
  }
  if (status === 'PUBLISHED') {
    return (
      <ActionDialog
        trigger={
          <>
            <ArchiveIcon aria-hidden="true" />
            {t('archive')}
          </>
        }
        title={t('archiveTitle')}
        description={t('archiveDescription')}
        confirm={t('archive')}
        done={t('archived')}
        destructive
        onConfirm={run('archive')}
      />
    );
  }
  return (
    <ActionDialog
      trigger={
        <>
          <RotateCcwIcon aria-hidden="true" />
          {t('restore')}
        </>
      }
      title={t('restoreTitle')}
      description={t('restoreDescription')}
      confirm={t('restore')}
      done={t('restored')}
      onConfirm={run('restore')}
    />
  );
}
