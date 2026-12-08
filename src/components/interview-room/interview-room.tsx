'use client';

import {
  type LocalParticipant,
  type Participant,
  type RemoteAudioTrack,
  Room,
  RoomEvent,
  Track,
  type VideoTrack,
} from 'livekit-client';
import {
  LogOutIcon,
  MicIcon,
  MicOffIcon,
  Volume2Icon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { joinInterviewAction } from '@/app/[locale]/app/interviews/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { InterviewRoom as InterviewRoomView } from '@/lib/api/ustad-lifecycle-shared';
import { cn } from '@/lib/utils';

type Phase = 'lobby' | 'connecting' | 'live' | 'left';

interface Tile {
  identity: string;
  name: string;
  local: boolean;
  video: VideoTrack | null;
  audio: RemoteAudioTrack | null;
  micOn: boolean;
  speaking: boolean;
}

function tileOf(participant: Participant, local: boolean): Tile {
  const camera = participant.getTrackPublication(Track.Source.Camera);
  const mic = participant.getTrackPublication(Track.Source.Microphone);
  const video =
    camera && !camera.isMuted ? ((camera.track as VideoTrack | undefined) ?? null) : null;
  const audio =
    !local && mic && !mic.isMuted ? ((mic.track as RemoteAudioTrack | undefined) ?? null) : null;
  return {
    identity: participant.identity,
    name: participant.name || participant.identity,
    local,
    video,
    audio,
    micOn: Boolean(mic && !mic.isMuted),
    speaking: participant.isSpeaking,
  };
}

function tilesOf(room: Room): Tile[] {
  const local: LocalParticipant = room.localParticipant;
  return [
    tileOf(local, true),
    ...[...room.remoteParticipants.values()].map((participant) => tileOf(participant, false)),
  ];
}

function VideoView({
  track,
  mirror,
  label,
}: {
  track: VideoTrack;
  mirror: boolean;
  label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      aria-label={label}
      className={cn('size-full bg-paper-sunken object-cover', mirror && '-scale-x-100')}
    />
  );
}

function AudioPlayer({ track }: { track: RemoteAudioTrack }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);
  return <audio ref={ref} autoPlay className="hidden" />;
}

/**
 * The in-platform interview room (PRD §6): two-way audio and video between
 * the applicant and the interviewer, with staff able to sit in. Not
 * recorded. The join button works only inside the window the API enforces
 * (15 minutes before the start until 30 minutes after the planned end).
 */
export function InterviewRoom({
  room: view,
  timeZone,
}: {
  room: InterviewRoomView;
  timeZone: string;
}) {
  const t = useTranslations('lifecycle.room');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [phase, setPhase] = useState<Phase>('lobby');
  const [error, setError] = useState<string>();
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const roomRef = useRef<Room | null>(null);

  const opensAt = new Date(view.opensAt).getTime();
  const closesAt = new Date(view.closesAt).getTime();
  const tooEarly = now < opensAt;
  const tooLate = now > closesAt;

  // Re-check the window every 20 seconds so the button opens on time.
  useEffect(() => {
    if (phase !== 'lobby') return;
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(
    () => () => {
      void roomRef.current?.disconnect();
      roomRef.current = null;
    },
    [],
  );

  const sync = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    setTiles(tilesOf(room));
    setAudioBlocked(!room.canPlaybackAudio);
    setMicOn(room.localParticipant.isMicrophoneEnabled);
    setCameraOn(room.localParticipant.isCameraEnabled);
  }, []);

  const join = async () => {
    setError(undefined);
    setPhase('connecting');
    const grant = await joinInterviewAction({ id: view.id });
    if (!grant.ok) {
      setError(problem(grant.error));
      setPhase('lobby');
      return;
    }
    const room = new Room({ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: true });
    roomRef.current = room;
    room
      .on(RoomEvent.ParticipantConnected, sync)
      .on(RoomEvent.ParticipantDisconnected, sync)
      .on(RoomEvent.TrackSubscribed, sync)
      .on(RoomEvent.TrackUnsubscribed, sync)
      .on(RoomEvent.TrackMuted, sync)
      .on(RoomEvent.TrackUnmuted, sync)
      .on(RoomEvent.LocalTrackPublished, sync)
      .on(RoomEvent.LocalTrackUnpublished, sync)
      .on(RoomEvent.ActiveSpeakersChanged, sync)
      .on(RoomEvent.AudioPlaybackStatusChanged, sync)
      .on(RoomEvent.Reconnecting, () => setReconnecting(true))
      .on(RoomEvent.Reconnected, () => {
        setReconnecting(false);
        sync();
      })
      .on(RoomEvent.Disconnected, () => {
        setReconnecting(false);
        roomRef.current = null;
        setTiles([]);
        setPhase('left');
      });
    try {
      await room.connect(grant.data.url, grant.data.token, { autoSubscribe: true });
    } catch {
      roomRef.current = null;
      setError(t('connectFailed'));
      setPhase('lobby');
      return;
    }
    try {
      await room.localParticipant.enableCameraAndMicrophone();
    } catch {
      // Permission denied or no device: stay in the room and say so.
      setError(t('deviceFailed'));
    }
    setPhase('live');
    sync();
  };

  const toggleMic = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled);
    } catch {
      setError(t('deviceFailed'));
    }
    sync();
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setCameraEnabled(!room.localParticipant.isCameraEnabled);
    } catch {
      setError(t('deviceFailed'));
    }
    sync();
  };

  const leave = async () => {
    await roomRef.current?.disconnect();
  };

  const startAudio = async () => {
    await roomRef.current?.startAudio();
    sync();
  };

  const time = (ms: number) =>
    format.dateTime(new Date(ms), { hour: 'numeric', minute: '2-digit', timeZone });

  if (phase === 'lobby' || phase === 'connecting' || phase === 'left') {
    return (
      <section
        aria-labelledby="room-lobby"
        className="space-y-md rounded-2xl border border-rule bg-paper-raised p-lg"
      >
        <h2 id="room-lobby" className="headline text-h3">
          {phase === 'left' ? t('leftTitle') : t('lobbyTitle')}
        </h2>
        <p className="max-w-[60ch] text-body text-ink-2">
          {phase === 'left'
            ? t('leftBody')
            : tooEarly
              ? t('opensAt', { time: time(opensAt) })
              : tooLate
                ? t('closed')
                : t('openUntil', { time: time(closesAt) })}
        </p>
        <ul className="space-y-1 text-body-sm text-ink-3">
          <li>{t('tipQuiet')}</li>
          <li>{t('tipDevices')}</li>
          <li>{t('notRecorded')}</li>
        </ul>
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <Button
          size="lg"
          onClick={() => void join()}
          disabled={phase === 'connecting' || tooEarly || tooLate}
        >
          <VideoIcon aria-hidden="true" />
          {phase === 'connecting' ? t('joining') : phase === 'left' ? t('rejoin') : t('join')}
        </Button>
      </section>
    );
  }

  return (
    <section aria-label={t('liveLabel')} className="space-y-md">
      {tiles
        .filter((tile) => tile.audio)
        .map((tile) => (
          <AudioPlayer key={`${tile.identity}-audio`} track={tile.audio as RemoteAudioTrack} />
        ))}
      {audioBlocked && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-sm rounded-xl border border-gold/50 bg-gold-tint px-md py-sm text-body-sm text-ink-1"
        >
          {t('audioBlocked')}
          <Button size="sm" onClick={() => void startAudio()}>
            <Volume2Icon aria-hidden="true" />
            {t('enableAudio')}
          </Button>
        </div>
      )}
      <ul
        className={cn(
          'grid gap-sm',
          tiles.length <= 1
            ? 'grid-cols-1'
            : tiles.length === 2
              ? 'md:grid-cols-2'
              : 'md:grid-cols-2 xl:grid-cols-3',
        )}
      >
        {tiles.map((tile) => (
          <li
            key={tile.identity}
            className={cn(
              'relative aspect-video overflow-hidden rounded-2xl border bg-paper-sunken',
              tile.speaking ? 'border-green ring-2 ring-green/40' : 'border-rule',
            )}
          >
            {tile.video ? (
              <VideoView
                track={tile.video}
                mirror={tile.local}
                label={tile.local ? t('you') : tile.name}
              />
            ) : (
              <div className="flex size-full items-center justify-center">
                <span
                  aria-hidden="true"
                  className="flex size-20 items-center justify-center rounded-full bg-green text-h3 font-semibold text-on-green"
                >
                  {tile.name.trim().charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <p className="absolute start-sm bottom-sm inline-flex max-w-[80%] items-center gap-1 rounded-full bg-ink-1/70 px-sm py-0.5 text-body-sm text-paper">
              {!tile.micOn && <MicOffIcon aria-label={t('muted')} className="size-3.5" />}
              <span className="truncate" dir="auto">
                {tile.local ? t('youNamed', { name: tile.name }) : tile.name}
              </span>
            </p>
          </li>
        ))}
      </ul>
      {tiles.length === 1 && <p className="text-body-sm text-ink-3">{t('waitingForOthers')}</p>}
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div
        role="toolbar"
        aria-label={t('controls')}
        className="flex flex-wrap items-center justify-center gap-sm rounded-2xl border border-rule bg-paper-raised p-sm"
      >
        <Button
          variant={micOn ? 'outline' : 'secondary'}
          onClick={() => void toggleMic()}
          aria-pressed={!micOn}
        >
          {micOn ? <MicIcon aria-hidden="true" /> : <MicOffIcon aria-hidden="true" />}
          {micOn ? t('mute') : t('unmute')}
        </Button>
        <Button
          variant={cameraOn ? 'outline' : 'secondary'}
          onClick={() => void toggleCamera()}
          aria-pressed={!cameraOn}
        >
          {cameraOn ? <VideoIcon aria-hidden="true" /> : <VideoOffIcon aria-hidden="true" />}
          {cameraOn ? t('cameraOff') : t('cameraOn')}
        </Button>
        <Button variant="destructive" onClick={() => void leave()}>
          <LogOutIcon aria-hidden="true" />
          {t('leave')}
        </Button>
      </div>
      {reconnecting && (
        <p role="status" className="text-center text-body-sm text-ink-3">
          {t('reconnecting')}
        </p>
      )}
    </section>
  );
}
