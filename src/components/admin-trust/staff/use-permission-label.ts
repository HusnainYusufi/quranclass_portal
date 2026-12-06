'use client';

import { useTranslations } from 'next-intl';

/** A permission's plain-language name, falling back to the API's English description. */
export function usePermissionLabel(): (key: string, fallback: string) => string {
  const t = useTranslations('adminTrust.staff.perm');
  return (key, fallback) => {
    // Keys come from the API, so they are checked at runtime rather than typed.
    const path = key as Parameters<typeof t>[0];
    return t.has(path) ? t(path) : fallback;
  };
}
