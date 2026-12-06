'use client';

import { FileIcon, FileImageIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { attachmentUrlAction } from '@/app/[locale]/app/(account)/support/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { formatBytes } from '@/lib/format';

/** Fetches a fresh, short-lived link and opens the file. */
export function AttachmentLink({
  ticketId,
  fileId,
  name,
  contentType,
  sizeBytes,
}: {
  ticketId: string;
  fileId: string;
  name: string | null;
  contentType: string;
  sizeBytes: number;
}) {
  const t = useTranslations('learner.support');
  const locale = useLocale();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const Icon = contentType.startsWith('image/') ? FileImageIcon : FileIcon;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await attachmentUrlAction({ ticketId, fileId });
          if (!result.ok) {
            toast.error(problem(result.error));
            return;
          }
          window.location.assign(result.data);
        })
      }
      className="inline-flex max-w-full items-center gap-xs rounded-md border border-rule bg-paper px-sm py-1 text-body-sm text-ink-2 transition-colors hover:border-green hover:text-ink-1 disabled:opacity-60 motion-reduce:transition-none"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0 text-green" />
      <span className="truncate" dir="auto">
        {name ?? t('attachment')}
      </span>
      <span className="shrink-0 tabular text-ink-4">{formatBytes(sizeBytes, locale)}</span>
    </button>
  );
}
