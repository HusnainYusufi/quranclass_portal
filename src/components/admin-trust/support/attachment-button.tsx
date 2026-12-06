'use client';

import { FileTextIcon, ImageIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { attachmentUrlAction } from '@/app/[locale]/admin/support/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import type { TicketAttachment } from '@/lib/api/admin-support';
import { formatBytes } from '@/lib/format';

/**
 * Opens an attachment through a fresh short-lived link. The window is opened
 * first, inside the click, so pop-up blockers allow it; the API logs the view.
 */
export function AttachmentButton({
  ticketId,
  attachment,
}: {
  ticketId: string;
  attachment: TicketAttachment;
}) {
  const t = useTranslations('adminTrust.support');
  const locale = useLocale();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const Icon = attachment.contentType.startsWith('image/') ? ImageIcon : FileTextIcon;

  const open = () => {
    const tab = window.open('', '_blank');
    startTransition(async () => {
      const result = await attachmentUrlAction({ id: ticketId, fileId: attachment.id });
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

  return (
    <button
      type="button"
      onClick={open}
      disabled={pending}
      className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-md border border-rule bg-paper-raised px-2.5 text-body-sm text-ink-1 transition-colors duration-[250ms] hover:border-rule-strong disabled:opacity-60"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
      <span dir="auto" className="truncate">
        {attachment.originalName ?? t('attachment')}
      </span>
      <span className="shrink-0 text-ink-3">{formatBytes(attachment.sizeBytes, locale)}</span>
    </button>
  );
}
