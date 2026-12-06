'use client';

import { BadgeCheckIcon, BanIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  approveCertificateAction,
  decideCertificateAction,
} from '@/app/[locale]/admin/certificates/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import type { CertificateKind, CertificateStatus } from '@/lib/api/admin-learning';

const HIFZ: readonly CertificateKind[] = ['HIFZ_JUZ', 'HIFZ_COMPLETE'];

/** Approve or reject a pending certificate, or revoke an issued one. You cannot approve your own request. */
export function CertificateActions({
  id,
  status,
  kind,
  label,
}: {
  id: string;
  status: CertificateStatus;
  kind: CertificateKind;
  label: string;
}) {
  const t = useTranslations('adminTrust.certificates');
  const hifz = HIFZ.includes(kind);

  if (status === 'PENDING_APPROVAL') {
    return (
      <div className="flex flex-wrap gap-xs">
        <ActionDialog
          trigger={
            <>
              <XIcon aria-hidden="true" />
              {t('reject')}
              <span className="sr-only">{label}</span>
            </>
          }
          triggerVariant="ghost"
          triggerSize="sm"
          title={t('rejectTitle')}
          description={t('rejectDescription')}
          confirm={t('reject')}
          done={t('rejected')}
          destructive
          text={{ label: t('reason'), hint: t('reasonHint'), minLength: 3, maxLength: 1000 }}
          onConfirm={(reason) => decideCertificateAction({ id, action: 'reject', reason })}
        />
        <ActionDialog
          trigger={
            <>
              <BadgeCheckIcon aria-hidden="true" />
              {t('approve')}
              <span className="sr-only">{label}</span>
            </>
          }
          triggerVariant="default"
          triggerSize="sm"
          title={t('approveTitle')}
          description={t(hifz ? 'approveHifzDescription' : 'approveDescription')}
          confirm={t('approveConfirm')}
          done={t('approved')}
          text={{
            label: t('academicAssessment'),
            hint: t(hifz ? 'academicAssessmentRequired' : 'academicAssessmentHint'),
            minLength: 3,
            maxLength: 2000,
            optional: !hifz,
          }}
          onConfirm={(text) =>
            approveCertificateAction({ id, ...(text ? { academicAssessment: text } : {}) })
          }
        />
      </div>
    );
  }
  if (status === 'ISSUED') {
    return (
      <ActionDialog
        trigger={
          <>
            <BanIcon aria-hidden="true" />
            {t('revoke')}
            <span className="sr-only">{label}</span>
          </>
        }
        triggerVariant="ghost"
        triggerSize="sm"
        title={t('revokeTitle')}
        description={t('revokeDescription')}
        confirm={t('revoke')}
        done={t('revoked')}
        destructive
        text={{ label: t('reason'), hint: t('revokeHint'), minLength: 3, maxLength: 1000 }}
        onConfirm={(reason) => decideCertificateAction({ id, action: 'revoke', reason })}
      />
    );
  }
  return null;
}
