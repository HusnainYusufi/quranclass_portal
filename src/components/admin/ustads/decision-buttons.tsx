'use client';

import { useTranslations } from 'next-intl';
import {
  approveChangeRequestAction,
  approveRateProposalAction,
  rejectChangeRequestAction,
  rejectRateProposalAction,
} from '@/app/[locale]/admin/ustads/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';

/**
 * Approve (with an optional note) or reject (with a reason the Ustad sees) a
 * rate proposal or a profile change request.
 */
export function DecisionButtons({
  kind,
  id,
  name,
}: {
  kind: 'proposal' | 'change';
  id: string;
  name: string;
}) {
  const t = useTranslations(kind === 'proposal' ? 'lifecycle.proposals' : 'lifecycle.changes');
  const approve = kind === 'proposal' ? approveRateProposalAction : approveChangeRequestAction;
  const reject = kind === 'proposal' ? rejectRateProposalAction : rejectChangeRequestAction;
  return (
    <div className="flex flex-wrap justify-end gap-xs">
      <ReasonDialog
        trigger={
          <>
            {t('approve')}
            <span className="sr-only">{name}</span>
          </>
        }
        triggerVariant="default"
        title={t('approveTitle', { name })}
        description={t('approveDescription')}
        label={t('approveNote')}
        confirm={t('approveConfirm')}
        done={t('approved', { name })}
        optional
        onConfirm={(note) => approve({ id, note })}
      />
      <ReasonDialog
        trigger={
          <>
            {t('reject')}
            <span className="sr-only">{name}</span>
          </>
        }
        triggerVariant="outline"
        title={t('rejectTitle', { name })}
        description={t('rejectDescription')}
        label={t('rejectReason')}
        confirm={t('rejectConfirm')}
        done={t('rejected', { name })}
        destructive
        onConfirm={(reason) => reject({ id, reason })}
      />
    </div>
  );
}
