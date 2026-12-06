'use client';

import {
  createAudioAnalyser,
  type LocalAudioTrack,
  type LocalVideoTrack,
  type RemoteAudioTrack,
  type RemoteVideoTrack,
} from 'livekit-client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Attaches a LiveKit video track to a <video>. Attaching to the visible
 * element lets adaptive stream pick a layer that fits its size.
 */
export function VideoTrackView({
  track,
  mirror,
  fit = 'cover',
  className,
  label,
}: {
  track: LocalVideoTrack | RemoteVideoTrack;
  mirror?: boolean;
  fit?: 'cover' | 'contain';
  className?: string;
  label?: string;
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
      className={cn(
        'size-full bg-paper-sunken',
        fit === 'cover' ? 'object-cover' : 'object-contain',
        mirror && '-scale-x-100',
        className,
      )}
    />
  );
}

/** Plays a remote participant's audio through a hidden <audio> element. */
export function AudioTrackPlayer({ track }: { track: RemoteAudioTrack }) {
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
 * Microphone level as eight bars, read from a Web Audio analyser. With
 * reduced motion the bars still reflect the level (it is information), but
 * without transitions.
 */
export function LevelMeter({
  track,
  label,
  className,
}: {
  track: LocalAudioTrack | null;
  label: string;
  className?: string;
}) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!track) return;
    const { calculateVolume, cleanup } = createAudioAnalyser(track, { cloneTrack: true });
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      if (time - last > 60) {
        last = time;
        setLevel(Math.min(1, calculateVolume() * 2.2));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      void cleanup();
    };
  }, [track]);
  const shown = track ? level : 0;
  const lit = Math.round(shown * 8);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown * 100)}
      className={cn('flex h-5 items-end gap-[3px]', className)}
    >
      {Array.from({ length: 8 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{ height: `${30 + i * 10}%` }}
          className={cn(
            'w-1.5 rounded-full transition-colors duration-150 motion-reduce:transition-none',
            i < lit ? (i >= 6 ? 'bg-gold' : 'bg-green') : 'bg-rule-strong',
          )}
        />
      ))}
    </div>
  );
}
