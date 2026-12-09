'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  acceptRequestWithAgreementAction,
  previewRequestAgreementAction,
} from '@/app/actions/schedule-changes';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useRouter } from '@/i18n/navigation';
import type { AgreementPreview } from '@/lib/api/scheduling-shared';
import { AgreementPreviewDialog } from './agreement-preview-dialog';

function AcceptFooter({
  requestId,
  studentName,
  preview,
  reload,
}: {
  requestId: string;
  studentName: string;
  preview: AgreementPreview;
  reload: () => void;
}) {
  const t = useTranslations('scheduling.review');
  const tRequests = useTranslations('teaching.requests');
  const problem = useProblemMessage();
  const router = useRouter();
  const id = useId();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const accept = () =>
    startTransition(async () => {
      const result = await acceptRequestWithAgreementAction({
        requestId,
        agreementVersion: preview.version,
      });
      if (!result.ok) {
        if (result.error.code === 'agreement-version-changed') {
          setChecked(false);
          setError(problem(result.error));
          reload();
          return;
        }
        setError(problem(result.error));
        return;
      }
      toast.success(tRequests('accepted', { name: studentName }));
      if (result.data.bookingId) router.push(`/app/ustad/bookings/${result.data.bookingId}`);
    });

  return (
    <div className="space-y-sm border-t border-rule pt-md">
      <div className="flex gap-sm">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(value) => setChecked(value === true)}
          className="mt-1 size-5"
        />
        <label htmlFor={id} className="text-body-sm text-ink-1">
          {t('consent', { version: preview.version })}
        </label>
      </div>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <Button type="button" disabled={!checked || pending} onClick={accept}>
        {pending ? tRequests('accepting') : t('accept')}
      </Button>
    </div>
  );
}

/**
 * The Ustad reads the agreement a request would create, ticks that they
 * accept that version, then accepts (PRD §8, AC-11). The API refuses if the
 * version changed in between, and the terms reload.
 */
export function RequestReview({
  requestId,
  studentName,
  viewerTimezone,
}: {
  requestId: string;
  studentName: string;
  viewerTimezone: string;
}) {
  const t = useTranslations('scheduling.review');
  return (
    <AgreementPreviewDialog
      load={() => previewRequestAgreementAction(requestId)}
      viewerTimezone={viewerTimezone}
      triggerLabel={t('trigger')}
      triggerVariant="default"
      description={t('description', { name: studentName })}
      footer={(preview, reload) => (
        <AcceptFooter
          requestId={requestId}
          studentName={studentName}
          preview={preview}
          reload={reload}
        />
      )}
    />
  );
}
