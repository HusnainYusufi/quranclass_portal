import { LocalAudioTrack, LocalVideoTrack, Room, Track } from 'livekit-client';
import type {
  CandidateType,
  NetworkTestGrant,
  NetworkVerdict,
  TransportProtocol,
} from '@/lib/api/classroom-live-shared';

/**
 * The pre-join network check (ARCHITECTURE §5.7). It joins a private test
 * room with a synthetic tone and a moving test card, so the camera and
 * microphone stay with the device check, and reads what the server reports
 * back: round trip, jitter, loss, the upload estimate and the ICE path.
 * The test room never counts as attendance.
 */

export interface ConnectionPath {
  candidateType: CandidateType | undefined;
  /** How media reaches the server: UDP, TCP, or TURN over TLS. */
  protocol: TransportProtocol | undefined;
}

export interface NetworkMetrics {
  rttMs: number | null;
  jitterMs: number | null;
  lossPercent: number | null;
  uplinkKbps: number | null;
}

export interface NetworkResult extends NetworkMetrics, ConnectionPath {
  verdict: NetworkVerdict;
  /** When the direct connection failed: whether the TURN relay could be reached. */
  relayReachable: boolean | null;
}

/** Thresholds for a clear recitation (ARCHITECTURE §5.7: usable audio at 300 ms, 5% loss). */
const WEAK = { rttMs: 400, jitterMs: 50, lossPercent: 5, uplinkKbps: 300 };
const FAIR = { rttMs: 250, jitterMs: 30, lossPercent: 2, uplinkKbps: 800 };
const PROBE_MS = 5_000;
const SAMPLE_MS = 1_000;
const CONNECT_TIMEOUT_MS = 12_000;

/** Pure: the verdict for a set of measurements. Unknown values never count against the link. */
export function verdictOf(metrics: NetworkMetrics, path: ConnectionPath): NetworkVerdict {
  const over = (value: number | null, limit: number) => value !== null && value > limit;
  const under = (value: number | null, limit: number) => value !== null && value < limit;
  if (
    over(metrics.rttMs, WEAK.rttMs) ||
    over(metrics.jitterMs, WEAK.jitterMs) ||
    over(metrics.lossPercent, WEAK.lossPercent) ||
    under(metrics.uplinkKbps, WEAK.uplinkKbps)
  ) {
    return 'weak';
  }
  if (
    over(metrics.rttMs, FAIR.rttMs) ||
    over(metrics.jitterMs, FAIR.jitterMs) ||
    over(metrics.lossPercent, FAIR.lossPercent) ||
    under(metrics.uplinkKbps, FAIR.uplinkKbps) ||
    // Media over TCP or TLS works, but stalls on loss: worth saying.
    path.protocol === 'tcp' ||
    path.protocol === 'tls'
  ) {
    return 'fair';
  }
  return 'good';
}

type Stat = Record<string, unknown> & { type: string; id: string };

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function statsOf(report: RTCStatsReport): Stat[] {
  const out: Stat[] = [];
  report.forEach((value: Stat) => out.push(value));
  return out;
}

function selectedPair(stats: Stat[]): Stat | undefined {
  const transport = stats.find((s) => s.type === 'transport' && s.selectedCandidatePairId);
  if (transport) return stats.find((s) => s.id === transport.selectedCandidatePairId);
  return stats.find(
    (s) => s.type === 'candidate-pair' && s.state === 'succeeded' && s.nominated === true,
  );
}

/** The local candidate of the selected pair: host/srflx/relay, and UDP/TCP/TLS. */
export function connectionPath(report: RTCStatsReport): ConnectionPath {
  const stats = statsOf(report);
  const pair = selectedPair(stats);
  const local = pair ? stats.find((s) => s.id === pair.localCandidateId) : undefined;
  const type = local?.candidateType;
  const candidateType =
    type === 'host' || type === 'srflx' || type === 'prflx' || type === 'relay' ? type : undefined;
  // For a relay, how the browser reaches TURN matters, not the relay's own leg.
  const raw =
    candidateType === 'relay' ? (local?.relayProtocol ?? local?.protocol) : local?.protocol;
  const protocol = raw === 'udp' || raw === 'tcp' || raw === 'tls' ? raw : undefined;
  return { candidateType, protocol };
}

function measure(reports: RTCStatsReport[]): NetworkMetrics {
  const rtts: number[] = [];
  const jitters: number[] = [];
  let uplink: number | null = null;
  let lost: number | null = null;
  let sent: number | null = null;
  for (const report of reports) {
    const stats = statsOf(report);
    const pair = selectedPair(stats);
    const pairRtt = num(pair?.currentRoundTripTime);
    if (pairRtt !== null) rtts.push(pairRtt * 1000);
    const bitrate = num(pair?.availableOutgoingBitrate);
    if (bitrate !== null) uplink = Math.max(uplink ?? 0, bitrate / 1000);
    for (const s of stats) {
      if (s.type !== 'remote-inbound-rtp' || s.kind !== 'audio') continue;
      const rtt = num(s.roundTripTime);
      if (rtt !== null && pairRtt === null) rtts.push(rtt * 1000);
      const jitter = num(s.jitter);
      if (jitter !== null) jitters.push(jitter * 1000);
      lost = num(s.packetsLost) ?? lost;
    }
    for (const s of stats) {
      if (s.type === 'outbound-rtp' && s.kind === 'audio') sent = num(s.packetsSent) ?? sent;
    }
  }
  const median = (values: number[]) => {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0);
  };
  return {
    rttMs: median(rtts),
    jitterMs: median(jitters),
    lossPercent:
      lost !== null && sent !== null && sent + lost > 0
        ? Math.round((Math.max(0, lost) / (sent + Math.max(0, lost))) * 1000) / 10
        : null,
    uplinkKbps: uplink === null ? null : Math.round(uplink),
  };
}

/** A soft 440 Hz tone: steady packets for loss and jitter, quiet if ever heard. */
function syntheticAudio(context: AudioContext): MediaStreamTrack {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  gain.gain.value = 0.02;
  oscillator.frequency.value = 440;
  const destination = context.createMediaStreamDestination();
  oscillator.connect(gain).connect(destination);
  oscillator.start();
  const [track] = destination.stream.getAudioTracks();
  if (!track) throw new Error('no-audio-track');
  return track;
}

/** A moving test card, so the encoder sends a realistic camera-like bitrate. */
function syntheticVideo(): { track: MediaStreamTrack; stop: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const context = canvas.getContext('2d');
  let frame = 0;
  const timer = setInterval(() => {
    if (!context) return;
    frame += 1;
    for (let i = 0; i < 24; i += 1) {
      context.fillStyle = `hsl(${(frame * 7 + i * 15) % 360} 50% ${30 + ((i * frame) % 40)}%)`;
      context.fillRect(
        ((i * 97 + frame * 13) % 640) - 40,
        ((i * 53 + frame * 7) % 360) - 40,
        80,
        80,
      );
    }
  }, 66);
  const [track] = canvas.captureStream(15).getVideoTracks();
  if (!track) {
    clearInterval(timer);
    throw new Error('no-video-track');
  }
  return { track, stop: () => clearInterval(timer) };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Can the TURN relay be reached at all? Used only after a direct connection failed. */
async function relayReachable(grant: NetworkTestGrant): Promise<boolean> {
  const room = new Room();
  try {
    await withTimeout(
      room.connect(grant.url, grant.token, {
        autoSubscribe: false,
        maxRetries: 0,
        rtcConfig: { iceTransportPolicy: 'relay' },
      }),
      CONNECT_TIMEOUT_MS,
    );
    return true;
  } catch {
    return false;
  } finally {
    await room.disconnect(true).catch(() => undefined);
  }
}

/** Runs the check end to end. Never throws: a failure is a `failed` verdict. */
export async function runNetworkCheck(grant: NetworkTestGrant): Promise<NetworkResult> {
  const room = new Room({ adaptiveStream: false, dynacast: false });
  const context = new AudioContext();
  let video: { track: MediaStreamTrack; stop: () => void } | null = null;
  let audioTrack: LocalAudioTrack | null = null;
  let videoTrack: LocalVideoTrack | null = null;
  try {
    await withTimeout(
      room.connect(grant.url, grant.token, { autoSubscribe: false, maxRetries: 0 }),
      CONNECT_TIMEOUT_MS,
    );
    audioTrack = new LocalAudioTrack(syntheticAudio(context), undefined, true);
    video = syntheticVideo();
    videoTrack = new LocalVideoTrack(video.track, undefined, true);
    await room.localParticipant.publishTrack(audioTrack, {
      source: Track.Source.Microphone,
      dtx: false,
      red: false,
    });
    await room.localParticipant.publishTrack(videoTrack, {
      source: Track.Source.Camera,
      simulcast: false,
      videoEncoding: { maxBitrate: 1_500_000, maxFramerate: 15 },
    });
    const reports: RTCStatsReport[] = [];
    for (let elapsed = 0; elapsed < PROBE_MS; elapsed += SAMPLE_MS) {
      await wait(SAMPLE_MS);
      const report = await videoTrack.getRTCStatsReport();
      if (report) reports.push(report);
    }
    const last = reports.at(-1);
    const path = last ? connectionPath(last) : { candidateType: undefined, protocol: undefined };
    const metrics = measure(reports);
    return { ...metrics, ...path, verdict: verdictOf(metrics, path), relayReachable: null };
  } catch {
    await room.disconnect(true).catch(() => undefined);
    return {
      rttMs: null,
      jitterMs: null,
      lossPercent: null,
      uplinkKbps: null,
      candidateType: undefined,
      protocol: undefined,
      verdict: 'failed',
      relayReachable: await relayReachable(grant),
    };
  } finally {
    await room.disconnect(true).catch(() => undefined);
    audioTrack?.stop();
    videoTrack?.stop();
    video?.stop();
    await context.close().catch(() => undefined);
  }
}
