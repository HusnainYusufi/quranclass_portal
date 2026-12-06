'use client';

import { VideoIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import type { SessionStatus } from '@/lib/api/bookings';
import { cn } from '@/lib/utils';
import { useZoned } from '../use-zoned';

const LIVE: ReadonlySet<SessionStatus> = new Set([
  'SCHEDULED',
  'WAITING_FOR_USTAD',
  'WAITING_FOR_STUDENT',
  'IN_PROGRESS',
]);

interface JoinButtonProps {
  sessionId: string;
  status: SessionStatus;
  joinOpensAt: string;
  joinClosesAt: string;
  viewerTimezone: string;
  /** Server time when the page rendered; the clock then ticks in the browser. */
  renderedAt: string;
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}

/**
 * Join opens a few minutes before the class and closes at its scheduled end,
 * the same window the API enforces. Before then the button says when it opens.
 */
export function JoinButton({
  sessionId,
  status,
  joinOpensAt,
  joinClosesAt,
  viewerTimezone,
  renderedAt,
  size = 'default',
  className,
}: JoinButtonProps) {
  const t = useTranslations('learner.classes');
  const z = useZoned(viewerTimezone);
  const [now, setNow] = useState(() => new Date(renderedAt).getTime());
  const opens = new Date(joinOpensAt).getTime();
  const closes = new Date(joinClosesAt).getTime();
  const live = LIVE.has(status);

  useEffect(() => {
    if (!live) return;
    const tick = window.setInterval(() => setNow(Date.now()), 15_000);
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(first);
    };
  }, [live]);

  if (status === 'TENTATIVE') {
    return <p className="text-body-sm text-ink-3">{t('joinAfterPayment')}</p>;
  }
  if (!live || now >= closes) return null;

  if (now < opens) {
    const soon = opens - now < 60 * 60 * 1000;
    return (
      <span className={cn('inline-flex flex-col items-start gap-0.5', className)}>
        <span
          aria-disabled="true"
          className={cn(
            'inline-flex items-center gap-xs rounded-full border border-rule-strong px-md text-body-sm text-ink-3',
            size === 'sm' ? 'h-9' : 'min-h-11',
          )}
        >
          <VideoIcon aria-hidden="true" className="size-4" />
          {soon
            ? t('opensIn', { time: z.relative(new Date(opens), new Date(now)) })
            : t('opensAt', { time: z.time(new Date(opens)) })}
        </span>
      </span>
    );
  }

  return (
    <ButtonLink href={`/classroom/${sessionId}`} size={size} className={cn('relative', className)}>
      <span aria-hidden="true" className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-on-green/70 motion-reduce:hidden" />
        <span className="relative inline-flex size-2 rounded-full bg-on-green" />
      </span>
      {status === 'IN_PROGRESS' ? t('rejoin') : t('join')}
    </ButtonLink>
  );
}
