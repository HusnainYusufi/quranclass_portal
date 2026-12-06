import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { SessionView } from '@/lib/api/bookings';
import { cn } from '@/lib/utils';
import { SessionStatusPill } from '../status-pill';
import { zoned } from '../zoned-format';
import { JoinButton } from './join-button';

interface ClassRowProps {
  session: SessionView;
  viewerTimezone: string;
  renderedAt: string;
  /** Name the learner on each row (parents with more than one child). */
  showLearner?: boolean;
  /** Offer the Join button (upcoming lists only). */
  joinable?: boolean;
}

/**
 * One class: a date tile, the time in the viewer's zone, who teaches whom and
 * its state. The whole row opens the class; Join sits above that link.
 */
export function ClassRow({
  session,
  viewerTimezone,
  renderedAt,
  showLearner = false,
  joinable = false,
}: ClassRowProps) {
  const t = useTranslations('learner.classes');
  const z = zoned(useFormatter(), viewerTimezone);
  const upcoming = session.status === 'SCHEDULED' || session.status === 'TENTATIVE';
  return (
    <li className="relative grid grid-cols-[auto_1fr] items-center gap-sm px-sm py-sm transition-colors duration-[250ms] focus-within:bg-green-tint hover:bg-green-tint motion-reduce:transition-none sm:grid-cols-[auto_1fr_auto] sm:gap-md sm:px-md">
      <span
        aria-hidden="true"
        className={cn(
          'grid w-13 place-items-center rounded-lg py-1.5 leading-none',
          upcoming ? 'bg-green-tint text-green' : 'bg-paper-sunken text-ink-3',
        )}
      >
        <span className="text-label uppercase">{z.weekdayShort(session.startsAt)}</span>
        <span className="tabular text-h3 font-medium">{z.dayNumber(session.startsAt)}</span>
        <span className="text-label">{z.monthShort(session.startsAt)}</span>
      </span>
      <span className="min-w-0 space-y-0.5">
        <span className="flex flex-wrap items-center gap-x-sm gap-y-1">
          <Link
            href={`/app/classes/${session.id}`}
            className="tabular text-body font-medium text-ink-1 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            <span className="sr-only">{z.longDate(session.startsAt)}, </span>
            {t('timeRange', { start: z.time(session.startsAt), end: z.time(session.endsAt) })}
          </Link>
          {session.kind !== 'REGULAR' && (
            <span className="rounded-full bg-gold-tint px-2 py-0.5 text-label text-gold-ink">
              {t(`kind.${session.kind}`)}
            </span>
          )}
          <SessionStatusPill status={session.status} />
        </span>
        <span className="block truncate text-body-sm text-ink-3" dir="auto">
          {session.role === 'USTAD'
            ? session.student.fullName
            : showLearner
              ? t('withFor', {
                  ustad: session.teacher.displayName,
                  learner: session.student.fullName,
                })
              : t('with', { ustad: session.teacher.displayName })}
        </span>
        {session.pendingReschedule && (
          <span className="block text-body-sm text-gold-ink">
            {session.pendingReschedule.requestedByMe ? t('moveAsked') : t('moveToAnswer')}
          </span>
        )}
      </span>
      {joinable && (
        <span className="relative z-10 col-span-2 sm:col-span-1">
          <JoinButton
            sessionId={session.id}
            status={session.status}
            joinOpensAt={session.joinOpensAt}
            joinClosesAt={session.joinClosesAt}
            viewerTimezone={viewerTimezone}
            renderedAt={renderedAt}
            size="sm"
          />
        </span>
      )}
    </li>
  );
}
