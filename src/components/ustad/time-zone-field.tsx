'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || null;
const serverZone = () => null;

interface TimeZoneFieldProps {
  /** The zone in the URL, or the default. */
  value: string;
  /** True when the URL named a zone: keep it rather than the browser's. */
  explicit: boolean;
  /** The note with a `{zone}` placeholder, already translated. */
  note: string;
}

/**
 * Sends the searcher's time zone with the filter form, so "morning" means
 * their morning. Without JavaScript the default zone is sent and named.
 */
export function TimeZoneField({ value, explicit, note }: TimeZoneFieldProps) {
  const detected = useSyncExternalStore(subscribe, browserZone, serverZone);
  const zone = explicit ? value : (detected ?? value);
  return (
    <>
      <input type="hidden" name="tz" value={zone} />
      <p className="text-body-sm text-ink-3">{note.replace('{zone}', zone.replaceAll('_', ' '))}</p>
    </>
  );
}
