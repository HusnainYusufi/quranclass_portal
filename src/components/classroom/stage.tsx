'use client';

import type { LocalVideoTrack } from 'livekit-client';
import { MicOffIcon, VideoOffIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { PeerView } from './controller';
import { VideoTrackView } from './media';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts.at(-1)] : parts;
  return (
    letters
      .map((part) => part?.[0] ?? '')
      .join('')
      .toUpperCase() || '·'
  );
}

/** A camera-off placeholder: initials in a gilt-edged medallion on the dark stage. */
function Medallion({ name, size }: { name: string; size: 'lg' | 'sm' }) {
  return (
    <div className="flex size-full items-center justify-center bg-paper-sunken">
      <span
        aria-hidden="true"
        className={cn(
          'frame flex items-center justify-center rounded-full bg-paper-raised tabular font-medium text-ink-2',
          size === 'lg' ? 'size-28 text-h3' : 'size-12 text-body-sm',
        )}
      >
        {initials(name)}
      </span>
    </div>
  );
}

interface TileProps {
  name: string;
  roleLabel?: string;
  video: PeerView['video'] | LocalVideoTrack | null;
  micMuted: boolean;
  speaking: boolean;
  mirror?: boolean;
  size: 'lg' | 'sm';
  /** Accessible label for the video element. */
  videoLabel: string;
  weak?: boolean;
  className?: string;
}

/**
 * One participant. Speaking lights the gilt edge (a gold ring, not motion);
 * a muted microphone and a weak connection are shown as quiet badges.
 */
export function Tile({
  name,
  roleLabel,
  video,
  micMuted,
  speaking,
  mirror,
  size,
  videoLabel,
  weak,
  className,
}: TileProps) {
  const t = useTranslations('classroom.stage');
  return (
    <figure
      className={cn(
        'relative isolate overflow-hidden rounded-xl bg-paper-sunken ring-1 ring-rule transition-shadow duration-[250ms] motion-reduce:transition-none',
        speaking &&
          'shadow-[0_0_0_4px_color-mix(in_oklch,var(--gold)_18%,transparent)] ring-2 ring-gold',
        className,
      )}
    >
      {video ? (
        <VideoTrackView track={video} mirror={mirror} label={videoLabel} />
      ) : (
        <Medallion name={name} size={size} />
      )}
      <figcaption
        className={cn(
          'absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-linear-to-t from-scrim to-transparent text-ink-1',
          size === 'lg' ? 'p-sm' : 'px-2 pt-4 pb-1.5',
        )}
      >
        <span className="min-w-0">
          <span
            dir="auto"
            className={cn('block truncate font-medium', size === 'lg' ? 'text-body' : 'text-label')}
          >
            {name}
          </span>
          {roleLabel && size === 'lg' && (
            <span className="block text-label text-ink-2">{roleLabel}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {weak && (
            <span className="rounded-full bg-warn px-2 py-0.5 text-label text-ink-1">
              {t('weak')}
            </span>
          )}
          {!video && size === 'lg' && (
            <VideoOffIcon aria-label={t('cameraOff')} className="size-4 text-ink-2" />
          )}
          {micMuted && (
            <span className="text-on-danger flex size-7 items-center justify-center rounded-full bg-danger">
              <MicOffIcon aria-label={t('muted')} className="size-3.5" />
            </span>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
