'use client';

import { EyeIcon, RadioIcon, WifiOffIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  refreshBoardAction,
  terminateClassAction,
} from '@/app/[locale]/admin/monitoring/sessions/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import { ButtonLink } from '@/components/ui/button-link';
import type { BoardBucket, LiveBoard, LiveBoardItem } from '@/lib/api/admin-classes';
import { cn } from '@/lib/utils';

const BUCKETS: readonly BoardBucket[] = ['live', 'waiting', 'upcoming', 'missed'];
const MIN_REFRESH_MS = 5_000;
const MAX_BACKOFF_MS = 60_000;

type Connection = 'live' | 'paused' | 'offline';

interface LiveBoardProps {
  initial: LiveBoard | null;
  timeZone: string;
  canTerminate: boolean;
  canOpenSessions: boolean;
}

/** Seconds since the board was generated, so live timers keep counting between polls. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * The live moderation board (PRD §12). Polls the API at the interval it asks
 * for, pauses while the tab is hidden, and backs off when the API is
 * unreachable. Timers tick locally between polls.
 */
export function LiveBoardView({
  initial,
  timeZone,
  canTerminate,
  canOpenSessions,
}: LiveBoardProps) {
  const t = useTranslations('adminTrust.board');
  const format = useFormatter();
  const now = useNow();
  const [board, setBoard] = useState<LiveBoard | null>(initial);
  const [connection, setConnection] = useState<Connection>(initial ? 'live' : 'offline');
  const [receivedAt, setReceivedAt] = useState(() => Date.now());
  const failures = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const tick = useRef<() => void>(() => undefined);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      window.clearTimeout(timer.current);
      if (document.hidden) {
        setConnection('paused');
        return;
      }
      const result = await refreshBoardAction();
      if (cancelled) return;
      let delay: number;
      if (result.ok) {
        failures.current = 0;
        setBoard(result.data);
        setReceivedAt(Date.now());
        setConnection('live');
        delay = Math.max(result.data.refreshSeconds * 1_000, MIN_REFRESH_MS);
      } else {
        failures.current += 1;
        setConnection('offline');
        delay = Math.min(MIN_REFRESH_MS * 2 ** failures.current, MAX_BACKOFF_MS);
      }
      if (!document.hidden) timer.current = window.setTimeout(() => tick.current(), delay);
    };
    tick.current = () => void poll();
    const first = window.setTimeout(() => tick.current(), initial ? MIN_REFRESH_MS : 0);
    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(timer.current);
        setConnection('paused');
      } else {
        tick.current();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [initial]);

  const refresh = useCallback(() => tick.current(), []);

  const grouped = useMemo(() => {
    const groups: Record<BoardBucket, LiveBoardItem[]> = {
      live: [],
      waiting: [],
      upcoming: [],
      missed: [],
    };
    for (const item of board?.items ?? []) groups[item.bucket].push(item);
    for (const bucket of BUCKETS) {
      groups[bucket].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    }
    return groups;
  }, [board]);

  // Seconds elapsed since the API computed liveSeconds.
  const drift = board ? (now - receivedAt) / 1_000 : 0;

  return (
    <>
      <div className="mb-lg flex flex-wrap items-center justify-between gap-md">
        <dl className="flex flex-wrap gap-x-xl gap-y-sm">
          {BUCKETS.map((bucket) => (
            <div key={bucket} className="min-w-20">
              <dt className="label-caps text-ink-3">{t(`buckets.${bucket}`)}</dt>
              <dd
                className={cn(
                  'tabular text-h2 font-semibold',
                  bucket === 'live' && grouped.live.length > 0 ? 'text-green' : 'text-ink-1',
                  bucket === 'missed' && grouped.missed.length > 0 && 'text-danger',
                )}
              >
                {grouped[bucket].length}
              </dd>
            </div>
          ))}
        </dl>
        <p
          role="status"
          className={cn(
            'inline-flex min-h-11 items-center gap-sm rounded-full border px-4 text-body-sm',
            connection === 'offline' ? 'border-danger/50 text-danger' : 'border-rule text-ink-2',
          )}
        >
          {connection === 'live' && (
            <span aria-hidden="true" className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-green opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2.5 rounded-full bg-green" />
            </span>
          )}
          {connection === 'paused' && (
            <span aria-hidden="true" className="size-2.5 rounded-full bg-ink-4" />
          )}
          {connection === 'offline' && <WifiOffIcon aria-hidden="true" className="size-4" />}
          {connection === 'live' &&
            t('updated', {
              time: format.dateTime(new Date(receivedAt), { timeStyle: 'medium', timeZone }),
            })}
          {connection === 'paused' && t('paused')}
          {connection === 'offline' && t('offline')}
        </p>
      </div>

      <div className="grid gap-md md:grid-cols-2 2xl:grid-cols-4">
        {BUCKETS.map((bucket) => (
          <section
            key={bucket}
            aria-labelledby={`bucket-${bucket}`}
            className={cn(
              'flex min-h-64 flex-col gap-sm rounded-xl border bg-paper-raised p-md',
              bucket === 'live' ? 'border-green/40' : 'border-rule',
            )}
          >
            <header className="flex items-center justify-between gap-sm">
              <h2 id={`bucket-${bucket}`} className="text-body font-medium text-ink-1">
                {t(`buckets.${bucket}`)}
              </h2>
              <span className="rounded-full bg-paper-sunken px-2.5 tabular text-body-sm text-ink-2">
                {grouped[bucket].length}
              </span>
            </header>
            <p className="text-body-sm text-ink-3">{t(`bucketHint.${bucket}`)}</p>
            {grouped[bucket].length === 0 ? (
              <div className="grid flex-1 place-items-center rounded-lg border border-dashed border-rule-strong p-md text-center">
                <span className="flex flex-col items-center gap-sm text-body-sm text-ink-3">
                  <span aria-hidden="true" className="size-2 rotate-45 bg-gold" />
                  {t('empty')}
                </span>
              </div>
            ) : (
              <ul className="space-y-sm">
                {grouped[bucket].map((item) => (
                  <li key={item.id}>
                    <ClassCard
                      item={item}
                      now={now}
                      drift={drift}
                      timeZone={timeZone}
                      canTerminate={canTerminate}
                      canOpenSessions={canOpenSessions}
                      onEnded={refresh}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

function Presence({ label, connected }: { label: string; connected: boolean }) {
  const t = useTranslations('adminTrust.board');
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className={cn(
          'size-2 shrink-0 rounded-full',
          connected ? 'bg-green' : 'border border-ink-4 bg-transparent',
        )}
      />
      <span dir="auto" className="truncate text-body-sm text-ink-1">
        {label}
      </span>
      <span className="sr-only">{connected ? t('inRoom') : t('notInRoom')}</span>
    </span>
  );
}

function ClassCard({
  item,
  now,
  drift,
  timeZone,
  canTerminate,
  canOpenSessions,
  onEnded,
}: {
  item: LiveBoardItem;
  now: number;
  drift: number;
  timeZone: string;
  canTerminate: boolean;
  canOpenSessions: boolean;
  onEnded: () => void;
}) {
  const t = useTranslations('adminTrust.board');
  const tStatus = useTranslations('adminTrust.enums.sessionStatus');
  const tKind = useTranslations('adminTrust.enums.sessionKind');
  const format = useFormatter();
  const starts = new Date(item.startsAt);
  const ends = new Date(item.endsAt);
  const lateSeconds = (now - starts.getTime()) / 1_000;
  const inRoom = item.bucket === 'live' || item.bucket === 'waiting';
  const late = inRoom && lateSeconds > 60 ? Math.floor(lateSeconds / 60) : 0;
  const lateParty =
    late > 0 && !item.connected.ustad
      ? 'ustad'
      : late > 0 && !item.connected.student
        ? 'student'
        : null;
  const time = `${format.dateTime(starts, { timeStyle: 'short', timeZone })}–${format.dateTime(ends, { timeStyle: 'short', timeZone })}`;

  return (
    <article
      aria-label={t('cardLabel', {
        ustad: item.teacher.displayName,
        student: item.student.fullName,
      })}
      className={cn(
        'rounded-lg border bg-paper p-sm',
        item.bucket === 'live' ? 'border-green/30' : 'border-rule',
        lateParty && 'border-warn/60',
      )}
    >
      <div className="flex items-center justify-between gap-sm">
        <span dir="ltr" className="tabular text-body-sm text-ink-2">
          {time}
        </span>
        <span className="flex items-center gap-xs">
          {item.kind !== 'REGULAR' && (
            <span className="rounded-full bg-gold-tint px-2 text-label text-gold-ink">
              {tKind(item.kind)}
            </span>
          )}
          {item.bucket === 'live' && item.liveSeconds !== null ? (
            <span className="inline-flex items-center gap-1 tabular text-body-sm font-medium text-green">
              <RadioIcon aria-hidden="true" className="size-3.5" />
              <span className="sr-only">{t('liveFor')}</span>
              {clock(item.liveSeconds + drift)}
            </span>
          ) : item.bucket === 'upcoming' ? (
            <span className="text-body-sm text-ink-3">{format.relativeTime(starts, now)}</span>
          ) : (
            <span className="text-body-sm text-ink-3">{tStatus(item.status)}</span>
          )}
        </span>
      </div>

      <div className="mt-xs grid gap-1">
        <Presence label={item.teacher.displayName} connected={item.connected.ustad} />
        <Presence label={item.student.fullName} connected={item.connected.student} />
      </div>

      {(lateParty || item.activeObservers > 0) && (
        <div className="mt-xs flex flex-wrap items-center gap-x-sm gap-y-1 text-body-sm">
          {lateParty && (
            <span className="text-warn">
              {t(lateParty === 'ustad' ? 'ustadLate' : 'studentLate', { minutes: late })}
            </span>
          )}
          {item.activeObservers > 0 && (
            <span className="inline-flex items-center gap-1 text-ink-3">
              <EyeIcon aria-hidden="true" className="size-3.5" />
              {t('observers', { count: item.activeObservers })}
            </span>
          )}
        </div>
      )}

      <div className="mt-sm flex flex-wrap gap-xs">
        {inRoom && (
          <ButtonLink href={`/admin/monitoring/${item.id}`} size="sm" variant="outline">
            <EyeIcon aria-hidden="true" />
            {t('observe')}
          </ButtonLink>
        )}
        {canOpenSessions && (
          <ButtonLink href={`/admin/monitoring/sessions/${item.id}`} size="sm" variant="ghost">
            {t('details')}
          </ButtonLink>
        )}
        {canTerminate && inRoom && (
          <ActionDialog
            trigger={t('end')}
            triggerVariant="ghost"
            triggerSize="sm"
            title={t('endTitle')}
            description={t('endDescription', {
              ustad: item.teacher.displayName,
              student: item.student.fullName,
            })}
            confirm={t('endConfirm')}
            done={t('ended')}
            destructive
            text={{ label: t('endReason'), hint: t('endHint'), minLength: 10, maxLength: 1000 }}
            onConfirm={(reason) => terminateClassAction({ id: item.id, reason })}
            onDone={onEnded}
          />
        )}
      </div>
    </article>
  );
}
