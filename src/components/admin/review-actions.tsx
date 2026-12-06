'use client';

import { PlayIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import {
  rejectApplicationAction,
  requestDocumentsAction,
  startReviewAction,
} from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { ApplicationStatus } from '@/lib/api/types';
import { ReasonDialog } from './reason-dialog';

const REJECTABLE: readonly ApplicationStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'DOCUMENTS_REQUIRED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
];

/** The status moves a reviewer can make from the header (PRD §6 workflow). */
export function ReviewActions({ id, status }: { id: string; status: ApplicationStatus }) {
  const t = useTranslations('review.actions');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();

  const start = () =>
    startTransition(async () => {
      const result = await startReviewAction({ id });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('reviewStarted'));
    });

  return (
    <div className="flex flex-wrap gap-sm">
      {status === 'SUBMITTED' && (
        <Button onClick={start} disabled={pending}>
          <PlayIcon aria-hidden="true" />
          {pending ? t('starting') : t('startReview')}
        </Button>
      )}
      {status === 'UNDER_REVIEW' && (
        <ReasonDialog
          trigger={t('requestDocuments')}
          title={t('requestTitle')}
          description={t('requestDescription')}
          label={t('requestLabel')}
          confirm={t('requestConfirm')}
          done={t('requested')}
          onConfirm={(note) => requestDocumentsAction({ id, note })}
        />
      )}
      {REJECTABLE.includes(status) && (
        <ReasonDialog
          trigger={t('reject')}
          triggerVariant="ghost"
          title={t('rejectTitle')}
          description={t('rejectDescription')}
          label={t('rejectLabel')}
          confirm={t('rejectConfirm')}
          done={t('rejected')}
          destructive
          onConfirm={(reason) => rejectApplicationAction({ id, reason })}
        />
      )}
    </div>
  );
}
