import { getNow } from 'next-intl/server';
import type { EarlyEnd, SessionDispute } from '@/lib/api/classroom-live-shared';
import { OutcomeCard } from './outcome-card';

/**
 * The class outcome card, shown only while there is something to see or do:
 * an early end, a dispute, or time left to raise one.
 */
export async function OutcomeSection(props: {
  sessionId: string;
  earlyEnd: EarlyEnd | null;
  dispute: SessionDispute | null;
  disputeUntil: string | null;
  timeZone: string;
}) {
  const now = await getNow();
  const open = props.disputeUntil !== null && now < new Date(props.disputeUntil);
  if (!props.earlyEnd && !props.dispute && !open) return null;
  return <OutcomeCard {...props} />;
}
