import { VideoIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ButtonLink } from '@/components/ui/button-link';
import { LIVE_STATUSES, type ClassSession, type SessionStatus } from '@/lib/api/classes';
import { cn } from '@/lib/utils';

const TONE: Partial<Record<SessionStatus, string>> = {
  IN_PROGRESS: 'bg-green-tint text-green',
  WAITING_FOR_USTAD: 'bg-gold-tint text-gold-ink',
  WAITING_FOR_STUDENT: 'bg-gold-tint text-gold-ink',
  COMPLETED: 'bg-paper-sunken text-ink-2',
  CANCELLED: 'bg-paper-sunken text-ink-3 line-through',
  RESCHEDULED: 'bg-paper-sunken text-ink-3',
  STUDENT_NO_SHOW: 'bg-danger/10 text-danger',
  USTAD_NO_SHOW: 'bg-danger/10 text-danger',
  BOTH_ABSENT: 'bg-danger/10 text-danger',
  INTERRUPTED: 'bg-warn/15 text-ink-1',
  UNDER_REVIEW: 'bg-warn/15 text-ink-1',
};

export function StatusPill({ status, label }: { status: SessionStatus; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center rounded-full px-2 py-0.5 text-label font-medium whitespace-nowrap',
        TONE[status] ?? 'bg-paper-sunken text-ink-2',
      )}
    >
      {label}
    </span>
  );
}

/**
 * Classes as a timeline: time, student, kind and status, with Join while the
 * room can still open. Times are in the Ustad's own zone.
 */
export async function ClassList({
  classes,
  timeZone,
  showDate = false,
  now,
}: {
  classes: ClassSession[];
  timeZone: string;
  showDate?: boolean;
  /** The request time, so "can still join" is decided once per render. */
  now: number;
}) {
  const t = await getTranslations('teaching.classes');
  const tStatus = await getTranslations('classEnums.status');
  const tKind = await getTranslations('classEnums.kind');
  const format = await getFormatter();
  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone });

  return (
    <ol className="divide-y divide-rule">
      {classes.map((session) => {
        const joinable =
          LIVE_STATUSES.includes(session.status) && now < new Date(session.joinClosesAt).getTime();
        return (
          <li key={session.id} className="flex flex-wrap items-center gap-x-md gap-y-xs py-sm">
            <div className="w-28 shrink-0 tabular">
              {showDate && (
                <p className="text-label text-ink-3">
                  {format.dateTime(new Date(session.startsAt), {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    timeZone,
                  })}
                </p>
              )}
              <p className="text-body-sm font-medium text-ink-1">
                {time(session.startsAt)}
                <span className="text-ink-3"> – {time(session.endsAt)}</span>
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <Link
                href={`/app/ustad/classes/${session.id}`}
                className="block truncate text-body font-medium text-ink-1 underline-offset-4 hover:underline"
                dir="auto"
              >
                {session.student.fullName}
              </Link>
              <p className="flex flex-wrap items-center gap-xs text-body-sm text-ink-3">
                {session.kind !== 'REGULAR' && <span>{tKind(session.kind)}</span>}
                <StatusPill status={session.status} label={tStatus(session.status)} />
                {session.pendingReschedule && (
                  <span className="text-gold-ink">{t('rescheduleProposed')}</span>
                )}
              </p>
            </div>
            {joinable && (
              <ButtonLink href={`/classroom/${session.id}`} size="sm">
                <VideoIcon aria-hidden="true" />
                {t('join')}
              </ButtonLink>
            )}
          </li>
        );
      })}
    </ol>
  );
}
