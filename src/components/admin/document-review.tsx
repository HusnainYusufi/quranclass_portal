'use client';

import { CheckIcon, ExternalLinkIcon, FileIcon, XIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { documentUrlAction, reviewDocumentAction } from '@/app/[locale]/admin/applications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { ApplicationDocument } from '@/lib/api/types';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ReasonDialog } from './reason-dialog';

interface DocumentReviewProps {
  applicationId: string;
  documents: ApplicationDocument[];
  canRead: boolean;
  canReview: boolean;
}

/** Each document with an audited view link and accept or reject (PRD §6, §28). */
export function DocumentReview({
  applicationId,
  documents,
  canRead,
  canReview,
}: DocumentReviewProps) {
  const t = useTranslations('review.documents');
  const tType = useTranslations('application.documents.type');
  const tStatus = useTranslations('application.documents.status');
  const locale = useLocale();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();

  if (documents.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('none')}</p>;
  }

  const view = (documentId: string) => {
    // Opened synchronously so pop-up blockers allow it, then pointed at the signed URL.
    const tab = window.open('about:blank', '_blank');
    startTransition(async () => {
      const result = await documentUrlAction({ id: applicationId, documentId });
      if (!result.ok) {
        tab?.close();
        toast.error(problem(result.error));
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = result.data.url;
      } else {
        window.location.assign(result.data.url);
      }
    });
  };

  const accept = (documentId: string) =>
    startTransition(async () => {
      const result = await reviewDocumentAction({
        id: applicationId,
        documentId,
        status: 'ACCEPTED',
      });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('accepted'));
    });

  return (
    <ul className="divide-y divide-rule">
      {documents.map((document) => (
        <li key={document.id} className="flex flex-wrap items-center gap-sm py-sm">
          <FileIcon aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
          <div className="min-w-0 flex-1">
            <p className="text-body-sm font-medium text-ink-1">{tType(document.type)}</p>
            <p className="truncate text-body-sm text-ink-3">
              {document.file.originalName ?? '—'} ·{' '}
              <span className="tabular">{formatBytes(document.file.sizeBytes, locale)}</span>
              {document.file.status !== 'CLEAN' && (
                <span className="text-warn"> · {t('notScanned')}</span>
              )}
            </p>
            {document.reviewNote && (
              <p className="text-body-sm text-ink-2">{t('note', { note: document.reviewNote })}</p>
            )}
          </div>
          <span
            className={cn(
              'text-body-sm',
              document.status === 'ACCEPTED' && 'text-ok',
              document.status === 'REJECTED' && 'text-danger',
              document.status === 'PENDING' && 'text-ink-3',
            )}
          >
            {tStatus(document.status)}
          </span>
          <div className="flex flex-wrap gap-xs">
            {canRead && (
              <Button variant="outline" onClick={() => view(document.id)} disabled={pending}>
                <ExternalLinkIcon aria-hidden="true" />
                {t('view')}
                <span className="sr-only">
                  {tType(document.type)} {t('opensNewTab')}
                </span>
              </Button>
            )}
            {canReview && document.status !== 'ACCEPTED' && (
              <Button
                variant="outline"
                onClick={() => accept(document.id)}
                disabled={pending || document.file.status !== 'CLEAN'}
              >
                <CheckIcon aria-hidden="true" />
                {t('accept')}
                <span className="sr-only">{tType(document.type)}</span>
              </Button>
            )}
            {canReview && document.status !== 'REJECTED' && (
              <ReasonDialog
                trigger={
                  <>
                    <XIcon aria-hidden="true" />
                    {t('reject')}
                    <span className="sr-only">{tType(document.type)}</span>
                  </>
                }
                triggerVariant="ghost"
                title={t('rejectTitle', { type: tType(document.type) })}
                description={t('rejectDescription')}
                label={t('rejectLabel')}
                confirm={t('rejectConfirm')}
                done={t('rejected')}
                destructive
                optional
                onConfirm={(note) =>
                  reviewDocumentAction({
                    id: applicationId,
                    documentId: document.id,
                    status: 'REJECTED',
                    ...(note ? { note } : {}),
                  })
                }
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
