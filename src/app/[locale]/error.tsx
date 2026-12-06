'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';

/** Error boundary for every page under a locale. */
export default function LocaleError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations();
  return (
    <main id="main" className="page-container grid min-h-[70svh] content-center py-2xl">
      <Notice
        as="h1"
        tone="problem"
        title={t('errors.errorTitle')}
        actions={
          <>
            <Button onClick={() => retry()}>{t('common.tryAgain')}</Button>
            <ButtonLink href="/" variant="ghost">
              {t('common.home')}
            </ButtonLink>
          </>
        }
      >
        <p>{t('errors.errorBody')}</p>
        {error.digest && (
          <p className="font-mono mt-xs text-body-sm text-ink-3" dir="ltr">
            {t('errors.reference', { digest: error.digest })}
          </p>
        )}
      </Notice>
    </main>
  );
}
