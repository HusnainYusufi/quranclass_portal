'use client';

import { FileTextIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type ReactNode } from 'react';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { AgreementTerms } from '@/components/learner/agreement-terms';
import { Button, type ButtonProps } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import type { ActionResult } from '@/lib/api/errors';
import type { AgreementPreview } from '@/lib/api/scheduling-shared';

/**
 * Opens the agreement a booking would carry, fetched fresh each time it
 * opens (PRD §8): the learner reads it before sending a request, the Ustad
 * before accepting one. `footer` adds actions under the terms.
 */
export function AgreementPreviewDialog({
  load,
  viewerTimezone,
  triggerLabel,
  triggerVariant = 'outline',
  triggerClassName,
  disabled,
  description,
  footer,
}: {
  load: () => Promise<ActionResult<AgreementPreview>>;
  viewerTimezone: string;
  triggerLabel: string;
  triggerVariant?: ButtonProps['variant'];
  triggerClassName?: string;
  disabled?: boolean;
  description: string;
  footer?: (preview: AgreementPreview, reload: () => void) => ReactNode;
}) {
  const t = useTranslations('scheduling.preview');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ActionResult<AgreementPreview> | null>(null);
  const [loading, startLoading] = useTransition();

  const fetchPreview = () =>
    startLoading(async () => {
      setResult(await load());
    });

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        className={triggerClassName}
        disabled={disabled}
        onClick={() => {
          setOpen(true);
          setResult(null);
          fetchPreview();
        }}
      >
        <FileTextIcon aria-hidden="true" />
        {triggerLabel}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          closeLabel={tCommon('close')}
          className="max-h-[90svh] overflow-y-auto sm:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div aria-live="polite" aria-busy={loading}>
            {loading || !result ? (
              <div className="space-y-sm" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="block h-16 w-full rounded-lg" />
                ))}
              </div>
            ) : !result.ok ? (
              <div className="space-y-sm">
                <p role="alert" className="text-body-sm text-danger">
                  {problem(result.error)}
                </p>
                <Button type="button" variant="outline" size="sm" onClick={fetchPreview}>
                  {t('retry')}
                </Button>
              </div>
            ) : (
              <div className="space-y-md">
                <p className="rounded-lg bg-paper-sunken px-sm py-xs text-body-sm text-ink-2">
                  {t('previewNote')}
                </p>
                <AgreementTerms agreement={result.data} viewerTimezone={viewerTimezone} />
                {footer?.(result.data, fetchPreview)}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
