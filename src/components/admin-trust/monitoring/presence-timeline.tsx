import { useFormatter, useTranslations } from 'next-intl';
import type { ConnectionEvent } from '@/lib/api/admin-classes';
import { cn } from '@/lib/utils';

type Role = ConnectionEvent['role'];

const ROLES: readonly Role[] = ['USTAD', 'STUDENT', 'GUARDIAN', 'OBSERVER'];

const BAR: Record<Role, string> = {
  USTAD: 'bg-green',
  STUDENT: 'bg-gold',
  GUARDIAN: 'bg-ink-3',
  OBSERVER: 'bg-ink-4',
};

interface Span {
  from: number;
  to: number;
}

/** Pairs JOINED and LEFT events per role into presence spans; an open span runs to `openUntil`. */
function spans(events: ConnectionEvent[], role: Role, openUntil: number): Span[] {
  const ordered = events
    .filter((event) => event.role === role)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const result: Span[] = [];
  // Several devices may join; count them so overlapping joins form one span.
  let open = 0;
  let start = 0;
  for (const event of ordered) {
    const at = new Date(event.occurredAt).getTime();
    if (event.type === 'JOINED') {
      if (open === 0) start = at;
      open += 1;
    } else if (open > 0) {
      open -= 1;
      if (open === 0) result.push({ from: start, to: at });
    }
  }
  if (open > 0) result.push({ from: start, to: Math.max(start, openUntil) });
  return result;
}

/**
 * Who was in the room, and when, against the scheduled window. Built from the
 * media server's join and leave events, so disputes can be decided on facts.
 */
export function PresenceTimeline({
  startsAt,
  endsAt,
  events,
  openUntil,
  timeZone,
}: {
  startsAt: string;
  endsAt: string;
  events: ConnectionEvent[];
  /** Where spans still open end: now for a live class, the end for a finished one. */
  openUntil: number;
  timeZone: string;
}) {
  const t = useTranslations('adminTrust.sessions');
  const tRole = useTranslations('adminTrust.enums.participantRole');
  const format = useFormatter();
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const times = events.map((event) => new Date(event.occurredAt).getTime());
  const windowStart = Math.min(start, ...times);
  const windowEnd = Math.max(
    end,
    openUntil > start ? Math.min(openUntil, end + 3_600_000) : end,
    ...times,
  );
  const total = Math.max(windowEnd - windowStart, 60_000);
  const pct = (at: number) => ((at - windowStart) / total) * 100;
  const rows = ROLES.filter(
    (role) => role === 'USTAD' || role === 'STUDENT' || events.some((e) => e.role === role),
  );
  const time = (at: number) => format.dateTime(new Date(at), { timeStyle: 'short', timeZone });

  return (
    <figure className="space-y-sm">
      <div className="space-y-sm">
        {rows.map((role) => {
          const roleSpans = spans(events, role, openUntil);
          return (
            <div key={role} className="grid grid-cols-[6.5rem_1fr] items-center gap-sm">
              <span className="text-body-sm text-ink-2">{tRole(role)}</span>
              <div className="relative h-7 overflow-hidden rounded-md bg-paper-sunken">
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 border-x border-dashed border-rule-strong bg-green-tint"
                  style={{ insetInlineStart: `${pct(start)}%`, width: `${pct(end) - pct(start)}%` }}
                />
                {roleSpans.map((span) => (
                  <span
                    key={span.from}
                    className={cn('absolute inset-y-1.5 rounded-sm', BAR[role])}
                    style={{
                      insetInlineStart: `${pct(span.from)}%`,
                      width: `${Math.max(pct(span.to) - pct(span.from), 0.6)}%`,
                    }}
                    title={`${time(span.from)}–${time(span.to)}`}
                  />
                ))}
                {roleSpans.length === 0 && (
                  <span className="absolute inset-0 grid place-items-center text-label text-ink-3">
                    {t('neverJoined')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-[6.5rem_1fr] gap-sm">
        <span />
        <div dir="ltr" className="flex justify-between tabular text-label text-ink-3">
          <span>{time(windowStart)}</span>
          <span>{time(windowEnd)}</span>
        </div>
      </div>
      <figcaption className="text-body-sm text-ink-3">{t('timelineCaption')}</figcaption>
      <ul className="sr-only">
        {rows.map((role) =>
          spans(events, role, openUntil).map((span) => (
            <li key={`${role}-${span.from}`}>
              {t('presenceSpan', { role: tRole(role), from: time(span.from), to: time(span.to) })}
            </li>
          )),
        )}
      </ul>
    </figure>
  );
}
