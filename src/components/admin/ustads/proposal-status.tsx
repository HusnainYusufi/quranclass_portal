import { useTranslations } from 'next-intl';
import type { ProposalStatus } from '@/lib/api/ustad-lifecycle-shared';
import { cn } from '@/lib/utils';

const TONE: Record<ProposalStatus, string> = {
  PENDING: 'bg-gold-tint text-gold-ink',
  APPROVED: 'bg-green-tint text-green-strong',
  REJECTED: 'bg-danger/10 text-danger',
  WITHDRAWN: 'bg-paper-sunken text-ink-3',
};

/** Status of a rate proposal or a change request. */
export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const t = useTranslations('lifecycle.proposalStatus');
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-body-sm font-medium whitespace-nowrap',
        TONE[status],
      )}
    >
      <span aria-hidden="true" className="size-1.5 rotate-45 bg-current opacity-70" />
      {t(status)}
    </span>
  );
}
