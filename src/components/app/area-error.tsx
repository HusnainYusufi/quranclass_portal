'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';

/** Error boundary content inside the signed-in shells. */
export function AreaError({ digest, retry }: { digest?: string; retry: () => void }) {
  const t = useTranslations();
  return (
    <Notice
      as="h1"
      tone="problem"
      title={t('errors.errorTitle')}
      actions={<Button onClick={() => retry()}>{t('common.tryAgain')}</Button>}
    >
      <p>{t('errors.errorBody')}</p>
      {digest && (
        <p className="font-mono mt-xs text-body-sm text-ink-3" dir="ltr">
          {t('errors.reference', { digest })}
        </p>
      )}
    </Notice>
  );
}
