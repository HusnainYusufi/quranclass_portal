'use client';

import { UserCheckIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { decideGuardianAction } from '@/app/[locale]/app/(account)/settings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { GuardianRequest } from '@/lib/api/account-shared';

/** Learners who named the signed-in person as their guardian (PRD §5, §28). */
export function GuardianRequests({
  requests,
  timeZone,
}: {
  requests: GuardianRequest[];
  timeZone: string;
}) {
  const t = useTranslations('account.requests');
  const tEnums = useTranslations('enums');
  const format = useFormatter();
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-gold/40 bg-paper-raised">
      {requests.map((request) => (
        <li key={request.id} className="flex flex-wrap items-center justify-between gap-md p-md">
          <div className="flex min-w-0 gap-sm">
            <UserCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-gold-ink" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium text-ink-1">
                {t('asks', {
                  name: request.learnerName,
                  relation: tEnums(`relation.${request.relation}`),
                })}
              </p>
              <p className="text-body-sm text-ink-3">
                {t('expires', {
                  date: format.dateTime(new Date(request.expiresAt), {
                    dateStyle: 'medium',
                    timeZone,
                  }),
                })}
              </p>
            </div>
          </div>
          <Decide id={request.id} name={request.learnerName} />
        </li>
      ))}
      <li className="bg-paper-sunken/40 px-md py-sm text-body-sm text-ink-3">{t('meaning')}</li>
    </ul>
  );
}

function Decide({ id, name }: { id: string; name: string }) {
  const t = useTranslations('account.requests');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const decide = (decision: 'confirm' | 'decline') =>
    startTransition(async () => {
      const result = await decideGuardianAction(id, decision);
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t(decision === 'confirm' ? 'confirmed' : 'declined', { name }));
    });
  return (
    <div className="flex gap-xs">
      <Button size="sm" disabled={pending} onClick={() => decide('confirm')}>
        {t('confirm')}
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => decide('decline')}>
        {t('decline')}
      </Button>
    </div>
  );
}
