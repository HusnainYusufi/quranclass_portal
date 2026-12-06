'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { startApplicationAction } from '@/app/[locale]/app/application/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { Gender } from '@/lib/api/types';

/** Opens a new draft after a rejection; the API says when that is allowed. */
export function ReapplyButton({
  displayName,
  gender,
  timeZone,
}: {
  displayName: string;
  gender: Gender;
  timeZone: string;
}) {
  const t = useTranslations('application.status');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();

  const reapply = () =>
    startTransition(async () => {
      const result = await startApplicationAction({ displayName, gender });
      if (result.ok) return;
      const from = result.error.details?.availableFrom;
      setMessage(
        result.error.code === 'reapplication-too-soon' && typeof from === 'string'
          ? t('reapplyFrom', {
              date: format.dateTime(new Date(from), { dateStyle: 'long', timeZone }),
            })
          : problem(result.error),
      );
    });

  return (
    <div className="space-y-xs">
      <Button type="button" variant="outline" onClick={reapply} disabled={pending}>
        {pending ? t('reapplying') : t('reapply')}
      </Button>
      {message && (
        <p role="status" className="text-body-sm text-ink-2">
          {message}
        </p>
      )}
    </div>
  );
}
