import {
  ConnectionQuality,
  type LocalAudioTrack,
  type LocalVideoTrack,
  type RemoteAudioTrack,
  type Room,
  Track,
} from 'livekit-client';

/** What the API accepts in `POST /classes/:id/quality` (one sample every 10 s). */
export interface QualitySample {
  sampledAt: string;
  rttMs?: number;
  jitterMs?: number;
  /** Basis points: 250 = 2.5%. */
  packetLossBp?: number;
  audioBitrateKbps?: number;
  videoBitrateKbps?: number;
  quality?: 'excellent' | 'good' | 'poor' | 'lost';
  audioOnly: boolean;
}

interface Counters {
  at: number;
  audioBytesSent: number;
  videoBytesSent: number;
  audioPacketsReceived: number;
  audioPacketsLost: number;
}

const clampInt = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)));

export function toQualityLabel(quality: ConnectionQuality): QualitySample['quality'] {
  switch (quality) {
    case ConnectionQuality.Excellent:
      return 'excellent';
    case ConnectionQuality.Good:
      return 'good';
    case ConnectionQuality.Poor:
      return 'poor';
    case ConnectionQuality.Lost:
      return 'lost';
    default:
      return undefined;
  }
}

/**
 * Reads WebRTC stats every call and turns the change since the last call into
 * one quality sample: round trip and jitter from the published microphone (as
 * the media server reports them), loss from the audio we receive, and the
 * bitrates we send. Recitation audio is what matters, so audio drives loss.
 */
export class QualitySampler {
  private last: Counters | null = null;

  constructor(private readonly room: Room) {}

  async sample(audioOnly: boolean): Promise<QualitySample> {
    const local = this.room.localParticipant;
    const mic = local.getTrackPublication(Track.Source.Microphone)?.track as
      LocalAudioTrack | undefined;
    const camera = local.getTrackPublication(Track.Source.Camera)?.track as
      LocalVideoTrack | undefined;
    const [audioSender, videoSenders] = await Promise.all([
      mic?.getSenderStats().catch(() => undefined),
      camera?.getSenderStats().catch(() => []) ?? Promise.resolve([]),
    ]);

    let packetsReceived = 0;
    let packetsLost = 0;
    let remoteJitter: number | undefined;
    for (const participant of this.room.remoteParticipants.values()) {
      const audio = participant.getTrackPublication(Track.Source.Microphone)?.track as
        RemoteAudioTrack | undefined;
      const stats = await audio?.getReceiverStats().catch(() => undefined);
      if (!stats) continue;
      packetsReceived += stats.packetsReceived ?? 0;
      packetsLost += stats.packetsLost ?? 0;
      if (stats.jitter !== undefined) remoteJitter = Math.max(remoteJitter ?? 0, stats.jitter);
    }

    const now = Date.now();
    const counters: Counters = {
      at: now,
      audioBytesSent: audioSender?.bytesSent ?? 0,
      videoBytesSent: (videoSenders ?? []).reduce((sum, s) => sum + (s.bytesSent ?? 0), 0),
      audioPacketsReceived: packetsReceived,
      audioPacketsLost: packetsLost,
    };

    const sample: QualitySample = {
      sampledAt: new Date(now).toISOString(),
      audioOnly,
      quality: toQualityLabel(local.connectionQuality),
    };
    if (audioSender?.roundTripTime !== undefined) {
      sample.rttMs = clampInt(audioSender.roundTripTime * 1000, 60_000);
    }
    const jitter = audioSender?.jitter ?? remoteJitter;
    if (jitter !== undefined) sample.jitterMs = clampInt(jitter * 1000, 60_000);

    const previous = this.last;
    if (previous) {
      const seconds = (now - previous.at) / 1000;
      if (seconds > 0) {
        sample.audioBitrateKbps = clampInt(
          ((counters.audioBytesSent - previous.audioBytesSent) * 8) / 1000 / seconds,
          100_000,
        );
        if (camera && !audioOnly) {
          sample.videoBitrateKbps = clampInt(
            ((counters.videoBytesSent - previous.videoBytesSent) * 8) / 1000 / seconds,
            100_000,
          );
        }
      }
      const received = counters.audioPacketsReceived - previous.audioPacketsReceived;
      const lost = counters.audioPacketsLost - previous.audioPacketsLost;
      if (received + lost > 0 && lost >= 0) {
        sample.packetLossBp = clampInt((lost / (received + lost)) * 10_000, 10_000);
      }
    }
    this.last = counters;
    return sample;
  }
}
