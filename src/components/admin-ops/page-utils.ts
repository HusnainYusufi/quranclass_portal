import 'server-only';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A UUID query value, or undefined (the API rejects anything else with 400). */
export function uuidParam(value: string | string[] | undefined): string | undefined {
  const v = one(value);
  return v && UUID.test(v) ? v : undefined;
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Status from the URL: a known value, `all`, or the queue's default. */
export function statusParam<S extends string>(
  value: string | string[] | undefined,
  statuses: readonly S[],
  fallback: S | 'all',
): S | 'all' {
  const v = one(value);
  if (v === 'all') return 'all';
  return statuses.find((s) => s === v) ?? fallback;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function dateParam(value: string | string[] | undefined): string | undefined {
  const v = one(value);
  return v && ISO_DATE.test(v) ? v : undefined;
}

export async function goTo(href: string): Promise<never> {
  return redirect({ href, locale: await getLocale() });
}
