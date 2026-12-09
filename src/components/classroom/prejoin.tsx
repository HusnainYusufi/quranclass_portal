'use client';

import {
  createLocalAudioTrack,
  createLocalVideoTrack,
  type LocalAudioTrack,
  type LocalVideoTrack,
  VideoPresets,
} from 'livekit-client';
import {
  CheckIcon,
  EyeIcon,
  MicIcon,
  MicOffIcon,
  ShieldAlertIcon,
  VideoIcon,
  VideoOffIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DeviceFields, useDeviceLists } from './device-fields';
import {
  loadPrefs,
  mediaProblem,
  micConstraints,
  savePrefs,
  type DevicePrefs,
  type MediaProblem,
} from './devices';
import { LevelMeter, VideoTrackView } from './media';

export interface JoinTracks {
  mic: LocalAudioTrack | null;
  camera: LocalVideoTrack | null;
  prefs: DevicePrefs;
}

interface PrejoinProps {
  heading: string;
  /** Time, people and kind of class: a short summary block. */
  summary: ReactNode;
  /** The token is in hand and the connection is warmed up. */
  ready: boolean;
  joining: boolean;
  error?: string;
  onJoin: (tracks: JoinTracks) => void;
  /** The network check, shown under the device settings. It never blocks joining. */
  network?: ReactNode;
}

function ToggleChip({
  on,
  label,
  onIcon,
  offIcon,
  onClick,
  disabled,
}: {
  on: boolean;
  label: string;
  onIcon: ReactNode;
  offIcon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-12 items-center justify-center rounded-full border transition-colors duration-[250ms] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none [&_svg]:size-5',
        on
          ? 'border-rule-strong bg-paper-raised/90 text-ink-1 hover:bg-paper-raised'
          : 'text-on-danger border-danger bg-danger',
        'disabled:opacity-40',
      )}
    >
      {on ? onIcon : offIcon}
    </button>
  );
}

/**
 * The device check (ARCHITECTURE §5.7): a mirrored preview, a live microphone
 * level, device pickers and recitation mode. Choices are remembered, so the
 * next class is one tap. The tracks made here are handed to the room, so the
 * camera and microphone never restart on join.
 */
export function Prejoin({
  heading,
  summary,
  ready,
  joining,
  error,
  onJoin,
  network,
}: PrejoinProps) {
  const t = useTranslations('classroom.prejoin');
  const [prefs, setPrefs] = useState<DevicePrefs>(loadPrefs);
  const [mic, setMic] = useState<LocalAudioTrack | null>(null);
  const [camera, setCamera] = useState<LocalVideoTrack | null>(null);
  const [micProblem, setMicProblem] = useState<MediaProblem | null>(null);
  const [cameraProblem, setCameraProblem] = useState<MediaProblem | null>(null);
  const [checking, setChecking] = useState(true);
  const handedOver = useRef(false);
  const lists = useDeviceLists(!checking && (mic !== null || camera !== null));

  // Open the devices once; the remembered choices pick which ones.
  useEffect(() => {
    let alive = true;
    const initial = loadPrefs();
    const made: { mic?: LocalAudioTrack; camera?: LocalVideoTrack } = {};
    const open = async () => {
      const [audio, video] = await Promise.allSettled([
        createLocalAudioTrack(micConstraints(initial.recitation, initial.mic)),
        createLocalVideoTrack({
          ...(initial.camera ? { deviceId: initial.camera } : {}),
          resolution: VideoPresets.h540.resolution,
          facingMode: 'user',
        }),
      ]);
      if (audio.status === 'fulfilled') made.mic = audio.value;
      if (video.status === 'fulfilled') made.camera = video.value;
      if (!alive) {
        made.mic?.stop();
        made.camera?.stop();
        return;
      }
      if (audio.status === 'fulfilled') {
        if (!initial.micOn) await audio.value.mute();
        setMic(audio.value);
      } else {
        setMicProblem(mediaProblem(audio.reason));
      }
      if (video.status === 'fulfilled') {
        if (!initial.cameraOn) await video.value.mute();
        setCamera(video.value);
      } else {
        setCameraProblem(mediaProblem(video.reason));
      }
      setChecking(false);
    };
    void open();
    return () => {
      alive = false;
      if (!handedOver.current) {
        made.mic?.stop();
        made.camera?.stop();
      }
    };
  }, []);

  const update = (next: Partial<DevicePrefs>) => {
    setPrefs((current) => {
      const merged = { ...current, ...next };
      savePrefs(merged);
      return merged;
    });
  };

  const toggleMic = async () => {
    if (!mic) return;
    const on = !prefs.micOn;
    if (on) await mic.unmute();
    else await mic.mute();
    update({ micOn: on });
  };

  const toggleCamera = async () => {
    if (!camera) return;
    const on = !prefs.cameraOn;
    if (on) await camera.unmute();
    else await camera.mute();
    update({ cameraOn: on });
  };

  const join = () => {
    handedOver.current = true;
    const finalPrefs = { ...prefs, checked: true };
    savePrefs(finalPrefs);
    onJoin({ mic, camera, prefs: finalPrefs });
  };

  const problemText = (kind: 'mic' | 'camera', problem: MediaProblem) =>
    t(`problem.${kind}.${problem}`);

  return (
    <div className="min-h-dvh bg-paper text-ink-1">
      <div className="page-container grid gap-lg py-lg lg:min-h-dvh lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:py-xl">
        {/* Preview: the mirror. */}
        <section aria-label={t('previewLabel')} className="space-y-sm">
          <div
            data-theme="dark"
            className="frame relative aspect-video overflow-hidden rounded-2xl bg-paper text-ink-1"
          >
            {camera && prefs.cameraOn ? (
              <VideoTrackView track={camera} mirror={prefs.mirror} label={t('previewVideo')} />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 p-md text-center text-body-sm text-ink-2">
                <VideoOffIcon aria-hidden="true" className="size-6 text-ink-3" />
                {checking
                  ? t('opening')
                  : cameraProblem
                    ? problemText('camera', cameraProblem)
                    : t('cameraIsOff')}
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-sm p-sm">
              <ToggleChip
                on={Boolean(mic) && prefs.micOn}
                label={prefs.micOn ? t('turnMicOff') : t('turnMicOn')}
                onIcon={<MicIcon aria-hidden="true" />}
                offIcon={<MicOffIcon aria-hidden="true" />}
                onClick={() => void toggleMic()}
                disabled={!mic}
              />
              <ToggleChip
                on={Boolean(camera) && prefs.cameraOn}
                label={prefs.cameraOn ? t('turnCameraOff') : t('turnCameraOn')}
                onIcon={<VideoIcon aria-hidden="true" />}
                offIcon={<VideoOffIcon aria-hidden="true" />}
                onClick={() => void toggleCamera()}
                disabled={!camera}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-sm rounded-xl border border-rule bg-paper-raised px-sm py-2">
            <span className="flex items-center gap-sm text-body-sm text-ink-2">
              <MicIcon aria-hidden="true" className="size-4 text-ink-3" />
              {mic ? t('micHint') : micProblem ? problemText('mic', micProblem) : t('opening')}
            </span>
            <LevelMeter track={mic && prefs.micOn ? mic : null} label={t('micLevel')} />
          </div>
        </section>

        {/* The class, the settings and the one button. */}
        <section className="space-y-md" aria-labelledby="prejoin-title">
          <div className="space-y-xs">
            <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
            <h1 id="prejoin-title" className="headline text-h2">
              {heading}
            </h1>
            <div className="text-body text-ink-2">{summary}</div>
          </div>

          <DeviceFields
            lists={lists}
            mic={prefs.mic}
            camera={prefs.camera}
            speaker={prefs.speaker}
            recitation={prefs.recitation}
            mirror={prefs.mirror}
            onMic={(id) => {
              update({ mic: id });
              void mic?.setDeviceId(id);
            }}
            onCamera={(id) => {
              update({ camera: id });
              void camera?.setDeviceId(id);
            }}
            onSpeaker={(id) => update({ speaker: id })}
            onRecitation={(on) => {
              update({ recitation: on });
              void mic?.restartTrack(micConstraints(on, prefs.mic));
            }}
            onMirror={(on) => update({ mirror: on })}
          />

          {network}

          <aside className="flex gap-sm rounded-xl border border-gold/50 bg-gold-tint p-sm text-body-sm text-ink-1">
            <EyeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
            <p>{t('monitoring')}</p>
          </aside>

          {micProblem === 'denied' && (
            <p role="alert" className="flex gap-2 text-body-sm text-danger">
              <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t('permissionHelp')}
            </p>
          )}
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-sm">
            <Button
              size="lg"
              onClick={join}
              disabled={!ready || joining || checking}
              className="min-w-48"
            >
              {joining ? t('joining') : !ready || checking ? t('preparing') : t('join')}
            </Button>
            <span className="flex items-center gap-1.5 text-body-sm text-ink-3" role="status">
              {ready && !checking ? (
                <>
                  <CheckIcon aria-hidden="true" className="size-4 text-ok" />
                  {t('ready')}
                </>
              ) : (
                <span
                  aria-hidden="true"
                  className="size-1.5 rotate-45 bg-gold motion-safe:animate-[breathe_1.4s_ease-in-out_infinite]"
                />
              )}
            </span>
          </div>
          {!mic && !checking && <p className="text-body-sm text-ink-3">{t('listenOnly')}</p>}
        </section>
      </div>
    </div>
  );
}
