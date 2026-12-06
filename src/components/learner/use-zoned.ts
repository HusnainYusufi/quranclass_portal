'use client';

import { useFormatter } from 'next-intl';
import { useMemo } from 'react';
import { zoned } from './zoned-format';

/** Client-side formatter in the viewer's time zone. */
export function useZoned(timeZone: string) {
  const format = useFormatter();
  return useMemo(() => zoned(format, timeZone), [format, timeZone]);
}
