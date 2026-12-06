'use client';

import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { moderateReviewAction } from '@/app/[locale]/admin/reviews/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import type { ReviewStatus } from '@/lib/api/admin-reviews';

/** Hide or restore one review, with a reason the moderation log keeps. */
export function ReviewActions({
  id,
  status,
  author,
}: {
  id: string;
  status: ReviewStatus;
  author: string;
}) {
  const t = useTranslations('adminTrust.reviews');
  const hide = status === 'PUBLISHED';
  return (
    <ActionDialog
      trigger={
        <>
          {hide ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
          {t(hide ? 'hide' : 'restore')}
          <span className="sr-only">{author}</span>
        </>
      }
      triggerVariant={hide ? 'outline' : 'ghost'}
      triggerSize="sm"
      title={t(hide ? 'hideTitle' : 'restoreTitle')}
      description={t(hide ? 'hideDescription' : 'restoreDescription')}
      confirm={t(hide ? 'hide' : 'restore')}
      done={t(hide ? 'hidden' : 'restored')}
      destructive={hide}
      text={{ label: t('reason'), hint: t('reasonHint'), minLength: 3, maxLength: 500 }}
      onConfirm={(reason) =>
        moderateReviewAction({ id, action: hide ? 'hide' : 'restore', reason })
      }
    />
  );
}
