import {
  type AudioPreset,
  ConnectionQuality,
  DisconnectReason,
  type LocalAudioTrack,
  type LocalVideoTrack,
  type Participant,
  type RemoteAudioTrack,
  type RemoteTrackPublication,
  type RemoteVideoTrack,
  Room,
  RoomEvent,
  Track,
  VideoPresets,
} from 'livekit-client';
import { QualitySampler, type QualitySample } from './quality';

/**
 * Recitation audio (ARCHITECTURE §5.7): Opus at 48 kbps mono, RED on for
 * loss resilience, DTX off so soft letters and long madd are never gated.
 * Audio has priority over video when bandwidth is short.
 */
export const RECITATION_AUDIO: AudioPreset = { maxBitrate: 48_000, priority: 'high' };

/** One-to-one lessons: 540p on top, 360p and 180p simulcast layers for weak links. */
const CAMERA_ENCODING = VideoPresets.h540.encoding;
const CAMERA_LAYERS = [VideoPresets.h180, VideoPresets.h360];

/** Poor quality for this long switches to audio only. */
const POOR_GRACE_MS = 8_000;
/** Good quality for this long offers to bring video back. */
const RECOVERED_AFTER_MS = 30_000;
const SAMPLE_EVERY_MS = 10_000;
const SAMPLES_PER_BATCH = 6;
/** Full rejoin attempts after LiveKit's own resume gives up. */
const REJOIN_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 30_000];

export type ClassPhase =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  /** Rejoin attempts ran out; the user can try again. */
  | 'lost'
  /** The user left. */
  | 'left'
  /** The room closed: the class ended or staff ended it. */
  | 'ended'
  /** Signed in elsewhere with the same account. */
  | 'replaced'
  | 'removed';

export type PeerRole = 'USTAD' | 'STUDENT' | 'GUARDIAN' | 'UNKNOWN';

export interface PeerView {
  identity: string;
  name: string;
  role: PeerRole;
  video: RemoteVideoTrack | null;
  audio: RemoteAudioTrack | null;
  micMuted: boolean;
  cameraOff: boolean;
  speaking: boolean;
  quality: ConnectionQuality;
}

export interface ClassSnapshot {
  phase: ClassPhase;
  peers: PeerView[];
  micOn: boolean;
  cameraOn: boolean;
  localVideo: LocalVideoTrack | null;
  localSpeaking: boolean;
  quality: ConnectionQuality;
  /** Video is off to protect the audio. */
  audioOnly: boolean;
  /** Audio-only was switched on by the connection monitor, not the user. */
  audioOnlyAuto: boolean;
  /** The connection has been good for a while during automatic audio-only. */
  canRestoreVideo: boolean;
  /** The browser blocked autoplay: a tap is needed to hear the other side. */
  audioBlocked: boolean;
  interruptions: number;
  rejoinAttempt: number;
}

export interface TokenGrant {
  url: string;
  token: string;
}

export interface ControllerOptions {
  mode: 'participant' | 'observer';
  /** A fresh token for a full rejoin; null when none can be had (the class closed). */
  refreshToken: () => Promise<TokenGrant | null>;
  /** Batches of quality samples (participants only). */
  onSamples?: (samples: QualitySample[]) => void;
}

const INITIAL: ClassSnapshot = {
  phase: 'idle',
  peers: [],
  micOn: false,
  cameraOn: false,
  localVideo: null,
  localSpeaking: false,
  quality: ConnectionQuality.Unknown,
  audioOnly: false,
  audioOnlyAuto: false,
  canRestoreVideo: false,
  audioBlocked: false,
  interruptions: 0,
  rejoinAttempt: 0,
};

function roleOf(participant: Participant): PeerRole {
  try {
    const role = (JSON.parse(participant.metadata ?? '{}') as { role?: string }).role;
    return role === 'USTAD' || role === 'STUDENT' || role === 'GUARDIAN' ? role : 'UNKNOWN';
  } catch {
    return 'UNKNOWN';
  }
}

/**
 * Owns one LiveKit room for the classroom page: connecting, publishing the
 * checked devices, in-place reconnection and full rejoin, automatic
 * audio-only on poor connections, and quality sampling. React reads it
 * through `subscribe`/`getSnapshot` (useSyncExternalStore).
 */
export class ClassroomController {
  readonly room: Room;
  private snapshot: ClassSnapshot = INITIAL;
  private readonly listeners = new Set<() => void>();
  private readonly sampler: QualitySampler;
  private samples: QualitySample[] = [];
  private sampleTimer: ReturnType<typeof setInterval> | null = null;
  private poorSince: number | null = null;
  private goodSince: number | null = null;
  private speaking = new Set<string>();
  private micTrack: LocalAudioTrack | null = null;
  private cameraTrack: LocalVideoTrack | null = null;
  private wantMic = true;
  private wantCamera = true;
  private rejoining = false;
  private disposed = false;
  private disposeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly options: ControllerOptions) {
    this.room = new Room({
      adaptiveStream: true,
      dynacast: true,
      disconnectOnPageLeave: true,
      stopLocalTrackOnUnpublish: false,
      publishDefaults: {
        audioPreset: RECITATION_AUDIO,
        dtx: false,
        red: true,
        simulcast: true,
        videoEncoding: CAMERA_ENCODING,
        videoSimulcastLayers: CAMERA_LAYERS,
        stopMicTrackOnMute: false,
      },
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
      videoCaptureDefaults: { resolution: VideoPresets.h540.resolution, facingMode: 'user' },
    });
    this.sampler = new QualitySampler(this.room);
    this.bindRoomEvents();
  }

  // ── useSyncExternalStore ──────────────────────────────────────────────────

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ClassSnapshot => this.snapshot;

  getServerSnapshot = (): ClassSnapshot => INITIAL;

  private patch(next: Partial<ClassSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener();
  }

  /** Rebuilds the parts of the snapshot that mirror the room. */
  private sync(): void {
    const local = this.room.localParticipant;
    const cameraPub = local.getTrackPublication(Track.Source.Camera);
    const micPub = local.getTrackPublication(Track.Source.Microphone);
    const peers: PeerView[] = [...this.room.remoteParticipants.values()].map((p) => {
      const video = p.getTrackPublication(Track.Source.Camera);
      const audio = p.getTrackPublication(Track.Source.Microphone);
      return {
        identity: p.identity,
        name: p.name || p.identity,
        role: roleOf(p),
        video: (video?.isSubscribed && video.isEnabled
          ? video.track
          : null) as RemoteVideoTrack | null,
        audio: (audio?.isSubscribed ? audio.track : null) as RemoteAudioTrack | null,
        micMuted: !audio || audio.isMuted,
        cameraOff: !video || video.isMuted,
        speaking: this.speaking.has(p.identity),
        quality: p.connectionQuality,
      };
    });
    this.patch({
      peers,
      micOn: Boolean(micPub && !micPub.isMuted),
      cameraOn: Boolean(cameraPub && !cameraPub.isMuted),
      localVideo: (cameraPub && !cameraPub.isMuted
        ? cameraPub.track
        : null) as LocalVideoTrack | null,
      localSpeaking: this.speaking.has(local.identity),
      quality: local.connectionQuality,
      audioBlocked: !this.room.canPlaybackAudio,
    });
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  /** Undo a pending dispose (React StrictMode remounts effects in development). */
  activate(): void {
    if (this.disposeTimer) clearTimeout(this.disposeTimer);
    this.disposeTimer = null;
  }

  /** Disconnects soon, unless the component remounts first. */
  scheduleDispose(): void {
    this.disposeTimer = setTimeout(() => void this.dispose(), 0);
  }

  private async dispose(): Promise<void> {
    this.disposed = true;
    this.stopSampling(true);
    await this.room.disconnect(true);
    this.micTrack?.stop();
    this.cameraTrack?.stop();
  }

  /** Warms DNS, TLS and the signal connection while the device check runs. */
  prepare(grant: TokenGrant): void {
    void this.room.prepareConnection(grant.url, grant.token).catch(() => undefined);
  }

  /**
   * Connects and publishes the tracks from the device check. Observers connect
   * subscribe-only and publish nothing.
   */
  async join(
    grant: TokenGrant,
    tracks: { mic: LocalAudioTrack | null; camera: LocalVideoTrack | null } = {
      mic: null,
      camera: null,
    },
  ): Promise<void> {
    this.micTrack = tracks.mic;
    this.cameraTrack = tracks.camera;
    this.wantMic = Boolean(tracks.mic && !tracks.mic.isMuted);
    this.wantCamera = Boolean(tracks.camera && !tracks.camera.isMuted);
    this.patch({ phase: 'connecting' });
    await this.room.connect(grant.url, grant.token, {
      autoSubscribe: true,
      maxRetries: 2,
      peerConnectionTimeout: 15_000,
    });
    await this.publishLocal();
    this.patch({ phase: 'connected', rejoinAttempt: 0 });
    this.sync();
    this.startSampling();
  }

  private async publishLocal(): Promise<void> {
    if (this.options.mode === 'observer') return;
    const local = this.room.localParticipant;
    if (this.micTrack) {
      await local.publishTrack(this.micTrack, {
        source: Track.Source.Microphone,
        audioPreset: RECITATION_AUDIO,
        dtx: false,
        red: true,
      });
      if (!this.wantMic) await this.micTrack.mute();
    }
    if (this.cameraTrack) {
      await local.publishTrack(this.cameraTrack, {
        source: Track.Source.Camera,
        simulcast: true,
        videoEncoding: CAMERA_ENCODING,
        videoSimulcastLayers: CAMERA_LAYERS,
      });
      if (!this.wantCamera || this.snapshot.audioOnly) await this.cameraTrack.mute();
    }
  }

  async leave(): Promise<void> {
    this.stopSampling(true);
    this.patch({ phase: 'left' });
    await this.room.disconnect(true);
  }

  /** After rejoin attempts ran out: try once more on the user's tap. */
  async retry(): Promise<void> {
    this.patch({ phase: 'reconnecting', rejoinAttempt: 0 });
    await this.rejoin();
  }

  // ── Controls ──────────────────────────────────────────────────────────────

  async setMic(on: boolean): Promise<void> {
    if (!this.micTrack) return;
    this.wantMic = on;
    if (on) await this.micTrack.unmute();
    else await this.micTrack.mute();
    this.sync();
  }

  async setCamera(on: boolean): Promise<void> {
    if (!this.cameraTrack) return;
    this.wantCamera = on;
    if (on && this.snapshot.audioOnly) {
      await this.setAudioOnly(false);
      return;
    }
    if (on) await this.cameraTrack.unmute();
    else await this.cameraTrack.mute();
    this.sync();
  }

  /** Switches devices without leaving the room. */
  async switchDevice(kind: 'audioinput' | 'videoinput' | 'audiooutput', deviceId: string) {
    await this.room.switchActiveDevice(kind, deviceId);
  }

  /**
   * Recitation mode turns the browser's noise suppression and auto gain off,
   * which flatten melodic recitation; echo cancellation stays on.
   */
  async setRecitationMode(on: boolean, deviceId?: string): Promise<void> {
    await this.micTrack?.restartTrack({
      ...(deviceId ? { deviceId } : {}),
      echoCancellation: true,
      noiseSuppression: !on,
      autoGainControl: !on,
      channelCount: 1,
    });
  }

  /** Video off both ways, audio kept; `auto` marks the connection monitor's choice. */
  async setAudioOnly(on: boolean, auto = false): Promise<void> {
    this.patch({ audioOnly: on, audioOnlyAuto: on && auto, canRestoreVideo: false });
    this.goodSince = null;
    for (const participant of this.room.remoteParticipants.values()) {
      const video = participant.getTrackPublication(Track.Source.Camera) as
        RemoteTrackPublication | undefined;
      video?.setEnabled(!on);
    }
    if (this.cameraTrack) {
      if (on) await this.cameraTrack.mute();
      else if (this.wantCamera) await this.cameraTrack.unmute();
    }
    this.sync();
  }

  /** A tap that lets the browser play the other side's audio. */
  async startAudio(): Promise<void> {
    await this.room.startAudio();
    this.sync();
  }

  // ── Room events ───────────────────────────────────────────────────────────

  private bindRoomEvents(): void {
    const room = this.room;
    const sync = () => this.sync();
    room
      .on(RoomEvent.ParticipantConnected, sync)
      .on(RoomEvent.ParticipantDisconnected, sync)
      .on(RoomEvent.TrackSubscribed, sync)
      .on(RoomEvent.TrackUnsubscribed, sync)
      .on(RoomEvent.TrackMuted, sync)
      .on(RoomEvent.TrackUnmuted, sync)
      .on(RoomEvent.LocalTrackPublished, sync)
      .on(RoomEvent.LocalTrackUnpublished, sync)
      .on(RoomEvent.AudioPlaybackStatusChanged, sync)
      .on(RoomEvent.TrackPublished, (publication: RemoteTrackPublication) => {
        // Keep incoming video off while in audio-only mode.
        if (this.snapshot.audioOnly && publication.source === Track.Source.Camera) {
          publication.setEnabled(false);
        }
        sync();
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        this.speaking = new Set(speakers.map((s) => s.identity));
        sync();
      })
      .on(RoomEvent.ConnectionQualityChanged, (quality: ConnectionQuality, participant) => {
        if (participant === room.localParticipant) this.watchQuality(quality);
        sync();
      })
      .on(RoomEvent.Reconnecting, () => this.patch({ phase: 'reconnecting' }))
      .on(RoomEvent.SignalReconnecting, () => this.patch({ phase: 'reconnecting' }))
      .on(RoomEvent.Reconnected, () => {
        this.patch({ phase: 'connected', interruptions: this.snapshot.interruptions + 1 });
        sync();
      })
      .on(RoomEvent.Disconnected, (reason?: DisconnectReason) => void this.onDisconnected(reason));
  }

  private async onDisconnected(reason?: DisconnectReason): Promise<void> {
    if (this.disposed || this.snapshot.phase === 'left') return;
    switch (reason) {
      case DisconnectReason.CLIENT_INITIATED:
        this.patch({ phase: 'left' });
        return;
      case DisconnectReason.ROOM_DELETED:
        this.stopSampling(true);
        this.patch({ phase: 'ended' });
        return;
      case DisconnectReason.DUPLICATE_IDENTITY:
        this.stopSampling(true);
        this.patch({ phase: 'replaced' });
        return;
      case DisconnectReason.PARTICIPANT_REMOVED:
        this.stopSampling(true);
        this.patch({ phase: 'removed' });
        return;
      default:
        this.patch({ phase: 'reconnecting', interruptions: this.snapshot.interruptions + 1 });
        await this.rejoin();
    }
  }

  /** Full rejoin with a fresh token, after LiveKit's own session resume gave up. */
  private async rejoin(): Promise<void> {
    if (this.rejoining) return;
    this.rejoining = true;
    try {
      for (let attempt = 0; attempt < REJOIN_DELAYS_MS.length; attempt += 1) {
        if (this.disposed || this.snapshot.phase === 'left') return;
        this.patch({ rejoinAttempt: attempt + 1 });
        await new Promise((resolve) => setTimeout(resolve, REJOIN_DELAYS_MS[attempt]));
        if (typeof navigator !== 'undefined' && navigator.onLine === false) continue;
        try {
          const grant = await this.options.refreshToken();
          if (!grant) {
            this.stopSampling(true);
            this.patch({ phase: 'ended' });
            return;
          }
          await this.room.connect(grant.url, grant.token, { autoSubscribe: true, maxRetries: 1 });
          await this.publishLocal();
          this.patch({ phase: 'connected', rejoinAttempt: 0 });
          this.sync();
          return;
        } catch {
          // Try again after the next delay.
        }
      }
      this.patch({ phase: 'lost' });
    } finally {
      this.rejoining = false;
    }
  }

  /** Steps down to audio only after sustained poor quality; offers video back once stable. */
  private watchQuality(quality: ConnectionQuality): void {
    const now = Date.now();
    const poor = quality === ConnectionQuality.Poor || quality === ConnectionQuality.Lost;
    if (poor) {
      this.goodSince = null;
      this.poorSince ??= now;
      const sustained = quality === ConnectionQuality.Lost || now - this.poorSince >= POOR_GRACE_MS;
      if (sustained && !this.snapshot.audioOnly && this.options.mode === 'participant') {
        void this.setAudioOnly(true, true);
      }
      if (this.snapshot.canRestoreVideo) this.patch({ canRestoreVideo: false });
      return;
    }
    this.poorSince = null;
    if (this.snapshot.audioOnlyAuto) {
      this.goodSince ??= now;
      if (now - this.goodSince >= RECOVERED_AFTER_MS && !this.snapshot.canRestoreVideo) {
        this.patch({ canRestoreVideo: true });
      }
    }
  }

  // ── Quality samples ───────────────────────────────────────────────────────

  private startSampling(): void {
    if (this.options.mode !== 'participant' || this.sampleTimer) return;
    this.sampleTimer = setInterval(() => void this.takeSample(), SAMPLE_EVERY_MS);
  }

  private async takeSample(): Promise<void> {
    if (this.snapshot.phase !== 'connected' && this.snapshot.phase !== 'reconnecting') return;
    // The connection monitor runs here too: quality events stop when nothing changes.
    this.watchQuality(this.room.localParticipant.connectionQuality);
    try {
      this.samples.push(await this.sampler.sample(this.snapshot.audioOnly));
    } catch {
      return;
    }
    if (this.samples.length >= SAMPLES_PER_BATCH) this.flush();
  }

  private flush(): void {
    if (this.samples.length === 0) return;
    const batch = this.samples.splice(0, 30);
    this.options.onSamples?.(batch);
  }

  private stopSampling(flush: boolean): void {
    if (this.sampleTimer) clearInterval(this.sampleTimer);
    this.sampleTimer = null;
    if (flush) this.flush();
  }
}
