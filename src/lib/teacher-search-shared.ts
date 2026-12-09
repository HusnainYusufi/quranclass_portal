/**
 * Marketplace search options shared by the filter form and the API module
 * (backend teachers/domain/catalog-search.ts). Client-safe.
 */

export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** Parts of the day, in the searcher's time zone. NIGHT runs past midnight. */
export const DAY_PARTS = ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export const CATALOG_SORTS = [
  'recommended',
  'rating',
  'experience',
  'price-asc',
  'price-desc',
  'newest',
] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

/** Minimum years of experience offered in the filter. */
export const EXPERIENCE_FLOORS = [1, 3, 5, 10] as const;

/** Minimum average rating offered in the filter (shown only while reviews are on). */
export const RATING_FLOORS = [3, 3.5, 4, 4.5] as const;

/** Monthly fee ceilings, in minor units (PKR 5,000, 8,000, 12,000, 20,000). */
export const MONTHLY_FEE_CEILINGS = [500_000, 800_000, 1_200_000, 2_000_000] as const;

/** Where Quran Class is based; the default for "time of day" until the browser says otherwise. */
export const DEFAULT_TIME_ZONE = 'Asia/Karachi';

const ZONE = /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+){0,2}$/;

/** True for an IANA time zone name this runtime knows, such as "Europe/London". */
export function isTimeZone(value: string | undefined): value is string {
  if (!value || value.length > 64 || !ZONE.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
