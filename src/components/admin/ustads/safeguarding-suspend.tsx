'use client';

import { ShieldAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { safeguardingSuspendAction } from '@/app/[locale]/admin/ustads/actions';
import { ReasonDialog } from '@/components/admin/reason-dialog';

/**
 * Emergency suspension pending a child-safety review (PRD §20, §28). It takes
 * effect at once: rooms close, upcoming classes are withdrawn and families
 * are told without the reason; the Ustad is not told the reason either.
 */
export function SafeguardingSuspend({ teacherId, name }: { teacherId: string; name: string }) {
  const t = useTranslations('lifecycle.safeguarding');
  return (
    <ReasonDialog
      trigger={
        <>
          <ShieldAlertIcon aria-hidden="true" />
          {t('trigger')}
          <span className="sr-only">{name}</span>
        </>
      }
      triggerVariant="destructive"
      title={t('title', { name })}
      description={t('description')}
      label={t('reason')}
      confirm={t('confirm')}
      done={t('done', { name })}
      destructive
      onConfirm={(reason) => safeguardingSuspendAction({ teacherId, reason })}
    />
  );
}
