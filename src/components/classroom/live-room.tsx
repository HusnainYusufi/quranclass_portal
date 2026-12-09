'use client';

import { ConnectionQuality } from 'livekit-client';
import {
  ColumnsIcon,
  EllipsisIcon,
  EyeIcon,
  KeyboardIcon,
  MicIcon,
  MicOffIcon,
  MonitorUpIcon,
  MonitorXIcon,
  PhoneOffIcon,
  RadioIcon,
  Settings2Icon,
  TriangleAlertIcon,
  Volume2Icon,
  VideoIcon,
  VideoOffIcon,
  WifiOffIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import {
  canShareScreen as browserCanShareScreen,
  type ClassroomController,
  type ClassSnapshot,
  type PeerRole,
  type PeerView,
} from './controller';
import { clock, useNow, useOffline, useWakeLock } from './hooks';
import { AudioTrackPlayer, VideoTrackView } from './media';
import { Tile } from './stage';

export type RoomFocus = 'lesson' | 'faces';

interface LiveRoomProps {
  controller: ClassroomController;
  snapshot: ClassSnapshot;
  mode: 'participant' | 'observer';
  heading: string;
  subheading: string;
  startsAt: string;
  endsAt: string;
  selfName: string;
  /** Mirror the self view (the device-check preference). */
  selfMirror?: boolean;
  /** Names to show while the other side has not joined yet. */
  expected: { name: string; role: PeerRole }[];
  /** The reader and tools, or the moderation panel. */
  side: ReactNode;
  sideTitle: string;
  onLeave: () => void;
  /** Extra items for the "More" menu (report a problem, settings). */
  menu?: ReactNode;
  /** Opens the device settings dialog (participants). */
  onOpenSettings?: () => void;
  /** This participant may share a screen (the token allows it). */
  canShareScreen?: boolean;
  /** The Ustad can end the class for everyone from the leave dialog. */
  onEndClass?: () => void;
}

/** Five minutes before the end, the clock turns gold. */
const ENDING_SOON_S = 5 * 60;

/** Follows the page theme (html[data-theme]) so the reader page matches it. */
function usePageTheme(): 'light' | 'dark' {
  return useSyncExternalStore(
    (notify) => {
      const observer = new MutationObserver(notify);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
      return () => observer.disconnect();
    },
    () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
    () => 'light',
  );
}

function QualityBars({ quality, label }: { quality: ConnectionQuality; label: string }) {
  const level =
    quality === ConnectionQuality.Excellent
      ? 4
      : quality === ConnectionQuality.Good
        ? 3
        : quality === ConnectionQuality.Poor
          ? 1
          : quality === ConnectionQuality.Lost
            ? 0
            : 2;
  const tone = level >= 3 ? 'bg-ok' : level === 2 ? 'bg-ink-3' : 'bg-warn';
  return (
    <span role="img" aria-label={label} className="flex h-4 items-end gap-[2px]">
      {[1, 2, 3, 4].map((bar) => (
        <span
          key={bar}
          aria-hidden="true"
          style={{ height: `${bar * 25}%` }}
          className={cn('w-[3px] rounded-full', bar <= level ? tone : 'bg-rule-strong')}
        />
      ))}
    </span>
  );
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.closest('[role="dialog"]') !== null
  );
}

/** The stage: the person you learn with, large; yourself, small; others in a row. */
function Stage({
  snapshot,
  mode,
  selfName,
  selfMirror = true,
  expected,
}: Pick<LiveRoomProps, 'snapshot' | 'mode' | 'selfName' | 'selfMirror' | 'expected'>) {
  const t = useTranslations('classroom.stage');
  const tRole = useTranslations('classroom.role');
  const roleLabel = (role: PeerRole) => (role === 'UNKNOWN' ? undefined : tRole(role));
  const peers = snapshot.peers;
  // Learners see the Ustad first; the Ustad sees the learner first.
  const ordered = [...peers].sort(
    (a, b) => Number(b.role === 'USTAD') - Number(a.role === 'USTAD'),
  );
  // A shared screen takes the stage; its sharer moves to a small tile.
  const sharer = ordered.find((peer) => peer.screen);
  const primary: PeerView | undefined = sharer ?? ordered[0];
  const others = ordered.filter((peer) => peer !== primary);
  const waitingFor = expected.find((person) => !peers.some((peer) => peer.role === person.role));
  const weak = (quality: ConnectionQuality) =>
    quality === ConnectionQuality.Poor || quality === ConnectionQuality.Lost;

  const screenTile = sharer?.screen ? (
    <figure className="relative size-full overflow-hidden rounded-xl bg-paper-sunken ring-1 ring-rule">
      <VideoTrackView
        track={sharer.screen}
        fit="contain"
        label={t('screenOf', { name: sharer.name })}
      />
      <figcaption className="absolute start-2 top-2 rounded-full bg-scrim px-2.5 py-1 text-label text-ink-1">
        {t('sharing', { name: sharer.name })}
      </figcaption>
    </figure>
  ) : null;

  if (mode === 'observer') {
    return (
      <div className="grid h-full content-center gap-sm p-sm sm:grid-cols-2">
        {screenTile && <div className="col-span-full aspect-video">{screenTile}</div>}
        {peers.length === 0 && (
          <p className="col-span-full py-xl text-center text-body text-ink-2">{t('emptyRoom')}</p>
        )}
        {ordered.map((peer) => (
          <Tile
            key={peer.identity}
            name={peer.name}
            roleLabel={roleLabel(peer.role)}
            video={peer.video}
            micMuted={peer.micMuted}
            speaking={peer.speaking}
            weak={weak(peer.quality)}
            size="lg"
            videoLabel={t('videoOf', { name: peer.name })}
            className="aspect-video"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-sm p-sm">
      <div className="relative min-h-0 flex-1">
        {screenTile && primary ? (
          <>
            {screenTile}
            <Tile
              name={primary.name}
              roleLabel={roleLabel(primary.role)}
              video={primary.video}
              micMuted={primary.micMuted}
              speaking={primary.speaking}
              weak={weak(primary.quality)}
              size="sm"
              videoLabel={t('videoOf', { name: primary.name })}
              className="absolute start-2 bottom-2 aspect-[3/4] w-[clamp(5.5rem,22%,9rem)] shadow-md"
            />
          </>
        ) : primary ? (
          <Tile
            name={primary.name}
            roleLabel={roleLabel(primary.role)}
            video={primary.video}
            micMuted={primary.micMuted}
            speaking={primary.speaking}
            weak={weak(primary.quality)}
            size="lg"
            videoLabel={t('videoOf', { name: primary.name })}
            className="size-full"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-sm rounded-xl bg-paper-sunken p-md text-center ring-1 ring-rule">
            <span className="flex gap-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  style={{ animationDelay: `${i * 0.2}s` }}
                  className="size-1.5 rotate-45 bg-gold motion-safe:animate-[breathe_1.6s_ease-in-out_infinite]"
                />
              ))}
            </span>
            <p className="text-body text-ink-1" role="status">
              {waitingFor ? t('waitingFor', { name: waitingFor.name }) : t('waiting')}
            </p>
            <p className="max-w-[34ch] text-body-sm text-ink-3">{t('waitingHint')}</p>
          </div>
        )}
        <Tile
          name={selfName}
          video={snapshot.localVideo}
          micMuted={!snapshot.micOn}
          speaking={snapshot.localSpeaking}
          mirror={selfMirror}
          size="sm"
          videoLabel={t('selfVideo')}
          className="absolute end-2 bottom-2 aspect-[3/4] w-[clamp(5.5rem,22%,9rem)] shadow-md"
        />
      </div>
      {others.length > 0 && (
        <div className="flex shrink-0 gap-2 overflow-x-auto">
          {others.map((peer) => (
            <Tile
              key={peer.identity}
              name={peer.name}
              roleLabel={roleLabel(peer.role)}
              video={peer.video}
              micMuted={peer.micMuted}
              speaking={peer.speaking}
              size="sm"
              videoLabel={t('videoOf', { name: peer.name })}
              className="aspect-video w-36 shrink-0"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function DockButton({
  label,
  shortcut,
  pressed,
  danger,
  onClick,
  children,
  disabled,
}: {
  label: string;
  shortcut?: string;
  pressed?: boolean;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={cn(
        'flex min-w-14 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-label text-ink-2 outline-none',
        'transition-colors duration-[250ms] focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none',
        'disabled:pointer-events-none disabled:opacity-40',
      )}
    >
      <span
        className={cn(
          'flex size-12 items-center justify-center rounded-full border border-rule-strong bg-paper-raised text-ink-1 transition-colors duration-[250ms] motion-reduce:transition-none sm:size-13',
          'hover:border-green hover:bg-green-tint [&_svg]:size-5',
          danger && 'text-on-danger border-danger bg-danger hover:border-danger hover:bg-danger/90',
        )}
      >
        {children}
      </span>
      <span className="max-w-20 truncate">{label}</span>
    </button>
  );
}

/**
 * The live classroom frame, shared by participants and observers: top bar
 * with the class clock and connection state, the stage, the side panel, and
 * the control dock. Reconnection shows in place; nothing jumps or blocks.
 */
export function LiveRoom({
  controller,
  snapshot,
  mode,
  heading,
  subheading,
  startsAt,
  endsAt,
  selfName,
  selfMirror,
  expected,
  side,
  sideTitle,
  onLeave,
  menu,
  onOpenSettings,
  canShareScreen = false,
  onEndClass,
}: LiveRoomProps) {
  const t = useTranslations('classroom.room');
  const tq = useTranslations('classroom.quality');
  const now = useNow(1000);
  const offline = useOffline();
  const pageTheme = usePageTheme();
  const [focus, setFocus] = useState<RoomFocus>('lesson');
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [shareError, setShareError] = useState(false);
  const participant = mode === 'participant';
  const screenSupported = useSyncExternalStore(
    () => () => undefined,
    browserCanShareScreen,
    () => false,
  );
  const showShare = participant && canShareScreen && screenSupported;
  const toggleShare = () => {
    setShareError(false);
    controller.setScreenShare(!snapshot.screenSharing).catch((error: unknown) => {
      // Cancelling the browser's picker is not an error worth showing.
      if (!(error instanceof DOMException && error.name === 'NotAllowedError')) setShareError(true);
    });
  };
  useWakeLock(snapshot.phase === 'connected' || snapshot.phase === 'reconnecting');

  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const elapsed = Math.max(0, (now - start) / 1000);
  const remaining = Math.max(0, (end - now) / 1000);
  const progress = Math.min(1, Math.max(0, (now - start) / (end - start)));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
      } else if (key === 'f') {
        setFocus((value) => (value === 'lesson' ? 'faces' : 'lesson'));
      } else if (participant && key === 'm') {
        void controller.setMic(!controller.getSnapshot().micOn);
      } else if (participant && key === 'v') {
        void controller.setCamera(!controller.getSnapshot().cameraOn);
      } else if (participant && key === 'a') {
        void controller.setAudioOnly(!controller.getSnapshot().audioOnly);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controller, participant]);

  const reconnecting = snapshot.phase === 'reconnecting' || offline;
  const qualityLabel = tq(
    snapshot.quality === ConnectionQuality.Excellent
      ? 'excellent'
      : snapshot.quality === ConnectionQuality.Good
        ? 'good'
        : snapshot.quality === ConnectionQuality.Poor
          ? 'poor'
          : snapshot.quality === ConnectionQuality.Lost
            ? 'lost'
            : 'unknown',
  );

  const sidePanel = (
    <section
      aria-label={sideTitle}
      data-theme={pageTheme}
      className="min-h-0 overflow-y-auto bg-paper text-ink-1 lg:rounded-xl lg:ring-1 lg:ring-rule"
    >
      {side}
    </section>
  );
  const stage = (
    <section aria-label={t('stageLabel')} className="min-h-0">
      <Stage
        snapshot={snapshot}
        mode={mode}
        selfName={selfName}
        selfMirror={selfMirror}
        expected={expected}
      />
    </section>
  );

  return (
    <div
      data-theme="dark"
      className="fixed inset-0 z-40 flex flex-col bg-paper [padding-block-end:env(safe-area-inset-bottom)] text-ink-1"
    >
      {snapshot.peers.map(
        (peer) => peer.audio && <AudioTrackPlayer key={peer.identity} track={peer.audio} />,
      )}

      {/* Top bar: what this is, the class clock, and the connection. */}
      <header className="relative flex h-14 shrink-0 items-center gap-sm border-b border-rule px-sm sm:px-md">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-body-sm font-medium text-ink-1">{heading}</h1>
          <p dir="auto" className="truncate text-label text-ink-3">
            {subheading}
          </p>
        </div>
        <p className="hidden tabular text-body-sm text-ink-2 sm:block" aria-live="off">
          <span className="sr-only">{t('elapsed')}</span>
          {clock(elapsed)}
          <span className="px-1.5 text-ink-4" aria-hidden="true">
            /
          </span>
          <span className="sr-only">{t('remaining')}</span>
          <span className={remaining <= ENDING_SOON_S ? 'text-gold' : 'text-ink-3'}>
            {clock(remaining)}
          </span>
        </p>
        {/* Small screens: the time left only, compact. */}
        <p
          className={cn(
            'tabular text-label sm:hidden',
            remaining <= ENDING_SOON_S ? 'text-gold' : 'text-ink-2',
          )}
          aria-live="off"
        >
          <span className="sr-only">{t('remaining')} </span>
          {clock(remaining)}
        </p>
        <span
          className="hidden items-center gap-1.5 rounded-full border border-gold/40 px-2.5 py-1 text-label text-gold md:inline-flex"
          title={t('monitoringFull')}
        >
          <EyeIcon aria-hidden="true" className="size-3.5" />
          {mode === 'observer' ? t('observingBadge') : t('monitoringShort')}
        </span>
        {/* Small screens: an eye that opens the notice inline, since hover titles don't exist on touch. */}
        <button
          type="button"
          onClick={() => setNoticeOpen((open) => !open)}
          aria-expanded={noticeOpen}
          aria-controls="room-monitoring-notice"
          aria-label={mode === 'observer' ? t('observingBadge') : t('monitoringShort')}
          className="flex size-9 items-center justify-center rounded-full border border-gold/40 text-gold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 md:hidden"
        >
          <EyeIcon aria-hidden="true" className="size-4" />
        </button>
        {/* One fixed slot: quality bars, or the reconnecting chip in their place. */}
        <span className="flex min-w-[7.5rem] justify-end" role="status" aria-live="polite">
          {reconnecting ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-warn/15 px-2.5 py-1 text-label text-warn">
              {offline ? (
                <WifiOffIcon aria-hidden="true" className="size-3.5" />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-1.5 rotate-45 bg-warn motion-safe:animate-[breathe_1.2s_ease-in-out_infinite]"
                />
              )}
              {offline ? t('offline') : t('reconnecting')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 text-label text-ink-3">
              <QualityBars quality={snapshot.quality} label={qualityLabel} />
              <span className="hidden lg:inline">{qualityLabel}</span>
            </span>
          )}
        </span>
        {/* The gilt edge: a hairline that fills as the class time passes. */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-px origin-left bg-gold/80 rtl:origin-right"
          style={{ transform: `scaleX(${progress})` }}
        />
      </header>

      {/* Inline notices: never modal, never covering the lesson. */}
      <div className="shrink-0 empty:hidden" aria-live="polite">
        {noticeOpen && (
          <div
            id="room-monitoring-notice"
            className="flex items-start gap-2 border-b border-rule bg-gold-tint px-md py-2 text-body-sm text-ink-1 md:hidden"
          >
            <EyeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
            {t('monitoringFull')}
          </div>
        )}
        {participant && snapshot.screenSharing && (
          <div className="flex flex-wrap items-center justify-between gap-sm border-b border-rule bg-green-tint px-md py-2 text-body-sm">
            <span className="flex items-center gap-2 text-ink-1">
              <MonitorUpIcon aria-hidden="true" className="size-4 text-green" />
              {t('youAreSharing')}
            </span>
            <Button size="sm" variant="outline" onClick={toggleShare}>
              {t('stopSharing')}
            </Button>
          </div>
        )}
        {shareError && (
          <div className="flex items-center gap-2 border-b border-rule bg-danger/10 px-md py-2 text-body-sm text-ink-1">
            <TriangleAlertIcon aria-hidden="true" className="size-4 text-danger" />
            {t('shareFailed')}
          </div>
        )}
        {snapshot.audioBlocked && (
          <div className="flex flex-wrap items-center justify-between gap-sm border-b border-rule bg-gold-tint px-md py-2 text-body-sm">
            <span className="flex items-center gap-2">
              <Volume2Icon aria-hidden="true" className="size-4 text-gold" />
              {t('audioBlocked')}
            </span>
            <Button size="sm" onClick={() => void controller.startAudio()}>
              {t('enableSound')}
            </Button>
          </div>
        )}
        {participant && snapshot.audioOnly && (
          <div className="flex flex-wrap items-center justify-between gap-sm border-b border-rule bg-paper-raised px-md py-2 text-body-sm">
            <span className="flex items-center gap-2 text-ink-2">
              <RadioIcon aria-hidden="true" className="size-4 text-gold" />
              {snapshot.audioOnlyAuto
                ? snapshot.canRestoreVideo
                  ? t('audioOnlyRecovered')
                  : t('audioOnlyAuto')
                : t('audioOnlyManual')}
            </span>
            <Button size="sm" variant="outline" onClick={() => void controller.setAudioOnly(false)}>
              {t('restoreVideo')}
            </Button>
          </div>
        )}
        {snapshot.phase === 'lost' && (
          <div className="flex flex-wrap items-center justify-between gap-sm border-b border-rule bg-danger/10 px-md py-2 text-body-sm">
            <span className="flex items-center gap-2 text-ink-1">
              <TriangleAlertIcon aria-hidden="true" className="size-4 text-danger" />
              {t('lost')}
            </span>
            <Button size="sm" onClick={() => void controller.retry()}>
              {t('retry')}
            </Button>
          </div>
        )}
      </div>

      {/* Lesson focus puts the reader in the main column (ARCHITECTURE §5.7). */}
      <main
        id="main"
        className={cn(
          'grid min-h-0 flex-1 grid-rows-[minmax(14rem,44dvh)_minmax(0,1fr)] gap-0 lg:grid-rows-1 lg:gap-sm lg:p-sm',
          focus === 'lesson'
            ? 'lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]'
            : 'lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]',
        )}
      >
        {focus === 'lesson' ? (
          <>
            <div className="contents lg:order-1 lg:block lg:min-h-0 [&>section]:row-start-2 lg:[&>section]:h-full">
              {sidePanel}
            </div>
            <div className="row-start-1 min-h-0 lg:order-2 lg:row-start-auto">{stage}</div>
          </>
        ) : (
          <>
            <div className="row-start-1 min-h-0 lg:row-start-auto">{stage}</div>
            <div className="contents lg:block lg:min-h-0 [&>section]:row-start-2 lg:[&>section]:h-full">
              {sidePanel}
            </div>
          </>
        )}
      </main>

      {/* Control dock: large, simple targets within thumb reach. */}
      <nav
        aria-label={t('controls')}
        className="flex shrink-0 items-start justify-center gap-1 border-t border-rule bg-paper px-2 pt-2 pb-2 sm:gap-2"
      >
        {participant && (
          <>
            <DockButton
              label={snapshot.micOn ? t('mute') : t('unmute')}
              shortcut="M"
              pressed={!snapshot.micOn}
              danger={!snapshot.micOn}
              onClick={() => void controller.setMic(!snapshot.micOn)}
            >
              {snapshot.micOn ? <MicIcon aria-hidden="true" /> : <MicOffIcon aria-hidden="true" />}
            </DockButton>
            <DockButton
              label={snapshot.cameraOn ? t('cameraOff') : t('cameraOn')}
              shortcut="V"
              pressed={!snapshot.cameraOn}
              onClick={() => void controller.setCamera(!snapshot.cameraOn)}
            >
              {snapshot.cameraOn ? (
                <VideoIcon aria-hidden="true" />
              ) : (
                <VideoOffIcon aria-hidden="true" />
              )}
            </DockButton>
            <DockButton
              label={t('audioOnly')}
              shortcut="A"
              pressed={snapshot.audioOnly}
              onClick={() => void controller.setAudioOnly(!snapshot.audioOnly)}
            >
              <RadioIcon aria-hidden="true" />
            </DockButton>
            {showShare && (
              <span className="hidden sm:contents">
                <DockButton
                  label={snapshot.screenSharing ? t('stopSharing') : t('shareScreen')}
                  pressed={snapshot.screenSharing}
                  onClick={toggleShare}
                >
                  {snapshot.screenSharing ? (
                    <MonitorXIcon aria-hidden="true" />
                  ) : (
                    <MonitorUpIcon aria-hidden="true" />
                  )}
                </DockButton>
              </span>
            )}
          </>
        )}
        <span className="hidden lg:contents">
          <DockButton
            label={focus === 'lesson' ? t('focusFaces') : t('focusLesson')}
            shortcut="F"
            onClick={() => setFocus((value) => (value === 'lesson' ? 'faces' : 'lesson'))}
          >
            <ColumnsIcon aria-hidden="true" className="rtl:-scale-x-100" />
          </DockButton>
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex min-w-14 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-label text-ink-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <span className="flex size-12 items-center justify-center rounded-full border border-rule-strong bg-paper-raised text-ink-1 transition-colors duration-[250ms] hover:border-green hover:bg-green-tint sm:size-13 [&_svg]:size-5">
                <EllipsisIcon aria-hidden="true" />
              </span>
              {t('more')}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="center" className="min-w-56">
            {showShare && (
              <DropdownMenuItem onSelect={toggleShare} className="sm:hidden">
                {snapshot.screenSharing ? (
                  <MonitorXIcon aria-hidden="true" />
                ) : (
                  <MonitorUpIcon aria-hidden="true" />
                )}
                {snapshot.screenSharing ? t('stopSharing') : t('shareScreen')}
              </DropdownMenuItem>
            )}
            {onOpenSettings && (
              <DropdownMenuItem onSelect={onOpenSettings}>
                <Settings2Icon aria-hidden="true" />
                {t('settings')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setHelpOpen(true)}>
              <KeyboardIcon aria-hidden="true" />
              {t('shortcuts')}
            </DropdownMenuItem>
            {menu}
          </DropdownMenuContent>
        </DropdownMenu>
        <DockButton
          label={mode === 'observer' ? t('stopObserving') : t('leave')}
          danger
          onClick={() => setConfirmLeave(true)}
        >
          <PhoneOffIcon aria-hidden="true" />
        </DockButton>
      </nav>

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent closeLabel={t('close')} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === 'observer' ? t('stopObservingTitle') : t('leaveTitle')}
            </DialogTitle>
            <DialogDescription>
              {mode === 'observer' ? t('stopObservingBody') : t('leaveBody')}
            </DialogDescription>
          </DialogHeader>
          {onEndClass && <p className="text-body-sm text-ink-2">{t('endHint')}</p>}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmLeave(false)}>
              {t('stay')}
            </Button>
            <Button
              variant={onEndClass ? 'outline' : 'destructive'}
              onClick={() => {
                setConfirmLeave(false);
                onLeave();
              }}
            >
              {mode === 'observer' ? t('stopObserving') : t('leave')}
            </Button>
            {onEndClass && (
              <Button
                variant="destructive"
                onClick={() => {
                  setConfirmLeave(false);
                  onEndClass();
                }}
              >
                {t('endForEveryone')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent closeLabel={t('close')} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('shortcuts')}</DialogTitle>
            <DialogDescription>{t('shortcutsBody')}</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-md gap-y-2 text-body-sm">
            {(participant ? (['M', 'V', 'A', 'F', '?'] as const) : (['F', '?'] as const)).map(
              (key) => (
                <div key={key} className="contents">
                  <dt>
                    <kbd className="inline-flex min-w-7 justify-center rounded-sm border border-rule-strong bg-paper-sunken px-1.5 py-0.5 font-sans text-label text-ink-1">
                      {key}
                    </kbd>
                  </dt>
                  <dd className="text-ink-2">{t(`keys.${key === '?' ? 'help' : key}`)}</dd>
                </div>
              ),
            )}
          </dl>
        </DialogContent>
      </Dialog>
    </div>
  );
}
