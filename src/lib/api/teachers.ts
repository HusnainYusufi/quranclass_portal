import 'server-only';
import { cache } from 'react';
import {
  CATALOG_SORTS,
  DAY_PARTS,
  EXPERIENCE_FLOORS,
  isTimeZone,
  MONTHLY_FEE_CEILINGS,
  RATING_FLOORS,
  WEEKDAYS,
} from '@/lib/teacher-search-shared';
import { apiRequest } from './client';
import {
  GENDERS,
  SPECIALIZATIONS,
  TEACHER_RANKS,
  type Page,
  type TeacherCard,
  type TeacherFilters,
  type TeacherProfile,
} from './types';

export const DEFAULT_TEACHER_PAGE_SIZE = 20;

/** Fee ceilings offered in the filter, in minor units (PKR 500, 1,000, 1,500, 2,500). */
export const HOURLY_FEE_CEILINGS = [50_000, 100_000, 150_000, 250_000] as const;

/** Fee floors offered in the filter, in minor units (PKR 500, 1,000, 1,500). */
export const HOURLY_FEE_FLOORS = [50_000, 100_000, 150_000] as const;

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pick<T extends string>(options: readonly T[], value: string | undefined): T | undefined {
  const upper = value?.toUpperCase();
  return options.find((option) => option === upper);
}

/** Every known option named by a repeated or comma-separated param, in canonical order. */
function pickAll<T extends string>(
  options: readonly T[],
  value: string | string[] | undefined,
): T[] | undefined {
  const named = new Set(
    (Array.isArray(value) ? value : [value ?? ''])
      .flatMap((item) => item.split(','))
      .map((item) => item.trim().toUpperCase()),
  );
  const found = options.filter((option) => named.has(option));
  return found.length > 0 ? found : undefined;
}

function oneOf(options: readonly number[], value: string | undefined): number | undefined {
  const number = Number(value);
  return value && options.includes(number) ? number : undefined;
}

/** Turns untrusted URL search params into valid catalog filters, dropping the rest. */
export function parseTeacherFilters(params: SearchParams): TeacherFilters {
  const q = first(params.q)?.trim().slice(0, 80);
  const language = first(params.language)?.toLowerCase();
  const cursor = first(params.cursor);
  const tz = first(params.tz);
  const sort = CATALOG_SORTS.find((option) => option === first(params.sort));
  const minFee = oneOf(HOURLY_FEE_FLOORS, first(params.minFee));
  const maxFee = oneOf(HOURLY_FEE_CEILINGS, first(params.maxFee));
  return {
    q: q || undefined,
    specialization: pick(SPECIALIZATIONS, first(params.specialization)),
    gender: pick(GENDERS, first(params.gender)),
    rank: pick(TEACHER_RANKS, first(params.rank)),
    language: language && /^[a-z]{2,3}$/.test(language) ? language : undefined,
    minExperience: oneOf(EXPERIENCE_FLOORS, first(params.minExp)),
    minRating: oneOf(RATING_FLOORS, first(params.rating)),
    // A floor above the ceiling would match nobody: keep the ceiling.
    minHourlyFeeMinor:
      minFee !== undefined && (maxFee === undefined || minFee < maxFee) ? minFee : undefined,
    maxHourlyFeeMinor: maxFee,
    maxMonthlyFeeMinor: oneOf(MONTHLY_FEE_CEILINGS, first(params.maxMonthly)),
    days: pickAll(WEEKDAYS, params.days),
    times: pickAll(DAY_PARTS, params.times),
    tz: isTimeZone(tz) ? tz : undefined,
    sort: sort === 'recommended' ? undefined : sort,
    trial: first(params.trial) === 'true' ? true : undefined,
    cursor: cursor && /^[0-9a-f-]{36}$/i.test(cursor) ? cursor : undefined,
  };
}

/** True when any filter narrows the list (sorting and the time zone do not). */
export function hasActiveFilters(filters: TeacherFilters): boolean {
  return Boolean(
    filters.q ||
    filters.specialization ||
    filters.gender ||
    filters.rank ||
    filters.language ||
    filters.minExperience ||
    filters.minRating ||
    filters.minHourlyFeeMinor ||
    filters.maxHourlyFeeMinor ||
    filters.maxMonthlyFeeMinor ||
    filters.days?.length ||
    filters.times?.length ||
    filters.trial,
  );
}

/** GET /teachers: approved, published Ustads only. Public. */
export function listTeachers(filters: TeacherFilters): Promise<Page<TeacherCard>> {
  return apiRequest<Page<TeacherCard>>('/teachers', {
    query: {
      q: filters.q,
      specialization: filters.specialization,
      language: filters.language,
      gender: filters.gender,
      rank: filters.rank,
      minExperience: filters.minExperience,
      minRating: filters.minRating,
      minHourlyFeeMinor: filters.minHourlyFeeMinor,
      maxHourlyFeeMinor: filters.maxHourlyFeeMinor,
      maxMonthlyFeeMinor: filters.maxMonthlyFeeMinor,
      days: filters.days?.join(','),
      times: filters.times?.join(','),
      // The time zone only matters for days and times.
      tz: filters.days || filters.times ? filters.tz : undefined,
      sort: filters.sort,
      trial: filters.trial,
      cursor: filters.cursor,
      limit: filters.limit ?? DEFAULT_TEACHER_PAGE_SIZE,
    },
  });
}

/**
 * GET /teachers/:id. Public. Throws ApiProblemError (404, `teacher-not-found`)
 * for unknown or unpublished Ustads. Deduplicated per request.
 */
export const getTeacher = cache((id: string): Promise<TeacherProfile> => {
  return apiRequest<TeacherProfile>(`/teachers/${encodeURIComponent(id)}`);
});

/** The URL query for a set of filters (the reverse of parseTeacherFilters). */
export function filtersToQuery(filters: TeacherFilters): Record<string, string> {
  const query: Record<string, string> = {};
  if (filters.q) query.q = filters.q;
  if (filters.specialization) query.specialization = filters.specialization;
  if (filters.gender) query.gender = filters.gender;
  if (filters.rank) query.rank = filters.rank;
  if (filters.language) query.language = filters.language;
  if (filters.minExperience) query.minExp = String(filters.minExperience);
  if (filters.minRating) query.rating = String(filters.minRating);
  if (filters.minHourlyFeeMinor) query.minFee = String(filters.minHourlyFeeMinor);
  if (filters.maxHourlyFeeMinor) query.maxFee = String(filters.maxHourlyFeeMinor);
  if (filters.maxMonthlyFeeMinor) query.maxMonthly = String(filters.maxMonthlyFeeMinor);
  if (filters.days) query.days = filters.days.join(',');
  if (filters.times) query.times = filters.times.join(',');
  if (filters.tz && (filters.days || filters.times)) query.tz = filters.tz;
  if (filters.sort) query.sort = filters.sort;
  if (filters.trial) query.trial = 'true';
  if (filters.cursor) query.cursor = filters.cursor;
  return query;
}
