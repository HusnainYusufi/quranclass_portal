'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface UstadPhotoProps {
  name: string;
  photoUrl: string | null;
  className?: string;
}

function initials(name: string): string {
  const words = name.replace(/^(ustad|ustadha|qari|hafiz)\s+/i, '').split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();
}

/**
 * The Ustad's approved photo, or their initials on a green tile when there is
 * none or it fails to load.
 */
export function UstadPhoto({ name, photoUrl, className }: UstadPhotoProps) {
  const [failed, setFailed] = useState(false);
  const base = cn(
    'relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-green-tint text-green',
    className,
  );
  if (photoUrl && !failed) {
    return (
      <span className={base}>
        {/* Photos come from the API's storage host, which varies by environment; next/image would need it allow-listed. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoUrl}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          // An image can fail before hydration attaches onError; check on mount.
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailed(true);
          }}
          className="size-full object-cover"
        />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={base}>
      <span className="headline text-h3" dir="auto">
        {initials(name)}
      </span>
    </span>
  );
}
