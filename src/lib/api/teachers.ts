import 'server-only';
import { cache } from 'react';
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

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pick<T extends string>(options: readonly T[], value: string | undefined): T | undefined {
  const upper = value?.toUpperCase();
  return options.find((option) => option === upper);
}

/** Turns untrusted URL search params into valid catalog filters, dropping the rest. */
export function parseTeacherFilters(params: SearchParams): TeacherFilters {
  const q = first(params.q)?.trim().slice(0, 80);
  const language = first(params.language)?.toLowerCase();
  const fee = Number(first(params.maxFee));
  const cursor = first(params.cursor);
  return {
    q: q || undefined,
    specialization: pick(SPECIALIZATIONS, first(params.specialization)),
    gender: pick(GENDERS, first(params.gender)),
    rank: pick(TEACHER_RANKS, first(params.rank)),
    language: language && /^[a-z]{2,3}$/.test(language) ? language : undefined,
    maxHourlyFeeMinor: (HOURLY_FEE_CEILINGS as readonly number[]).includes(fee) ? fee : undefined,
    trial: first(params.trial) === 'true' ? true : undefined,
    cursor: cursor && /^[0-9a-f-]{36}$/i.test(cursor) ? cursor : undefined,
  };
}

export function hasActiveFilters(filters: TeacherFilters): boolean {
  return Boolean(
    filters.q ||
    filters.specialization ||
    filters.gender ||
    filters.rank ||
    filters.language ||
    filters.maxHourlyFeeMinor ||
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
      maxHourlyFeeMinor: filters.maxHourlyFeeMinor,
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
  if (filters.maxHourlyFeeMinor) query.maxFee = String(filters.maxHourlyFeeMinor);
  if (filters.trial) query.trial = 'true';
  if (filters.cursor) query.cursor = filters.cursor;
  return query;
}
