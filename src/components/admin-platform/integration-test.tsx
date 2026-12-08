'use client';

import { SendIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { testIntegrationAction } from '@/app/[locale]/admin/notifications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { TestChannel } from '@/lib/api/admin-platform-shared';

/** Sends a test message to the signed-in staff member and says where it went. */
export function IntegrationTest({ channel }: { channel: TestChannel }) {
  const t = useTranslations('adminPlatform.integrations');
  const problem = useProblemMessage();
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-xs">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await testIntegrationAction({ channel });
            if (!result.ok) {
              setOutcome({ ok: false, text: problem(result.error) });
              return;
            }
            const { ok, target, detail } = result.data;
            setOutcome(
              ok
                ? { ok, text: target ? t('testOk', { target }) : t('testOkNoTarget') }
                : { ok, text: detail ? `${t('testFailed')}: ${detail}` : t('testFailed') },
            );
          })
        }
      >
        <SendIcon aria-hidden="true" />
        {pending ? t('testing') : t('test')}
      </Button>
      <p
        role="status"
        className={outcome?.ok === false ? 'text-body-sm text-danger' : 'text-body-sm text-ink-2'}
      >
        {outcome?.text}
      </p>
    </div>
  );
}
