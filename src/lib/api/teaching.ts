import 'server-only';
import { cache } from 'react';
import { apiRequest } from './client';
import type { Assignment, AssessmentBrief } from './classes';
import type { ProgressInsights } from './lms-shared';
import type { Page } from './types';

/**
 * The Ustad's workspace: weekly availability, time off, booking requests,
 * taught bookings and learner progress. Shapes mirror the backend contracts in
 * `src/modules/{scheduling,booking,learning}/*.contracts.ts`.
 */

const auth = 'required' as const;

// ── Availability ────────────────────────────────────────────────────────────

export interface WeeklyWindow {
  /** ISO weekday: 1 = Monday ... 7 = Sunday. */
  weekday: number;
  /** Minutes from local midnight. */
  startMinute: number;
  endMinute: number;
}

export interface Availability {
  timezone: string;
  windows: WeeklyWindow[];
}

export const EXCEPTION_KINDS = ['LEAVE', 'BREAK', 'BLOCKED'] as const;
export type ExceptionKind = (typeof EXCEPTION_KINDS)[number];

export interface AvailabilityException {
  id: string;
  kind: ExceptionKind;
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

/** GET /me/availability */
export const getOwnAvailability = cache((): Promise<Availability> =>
  apiRequest<Availability>('/me/availability', { auth }),
);

/** PUT /me/availability: replaces every weekly window. */
export function putOwnAvailability(input: {
  timezone?: string;
  windows: WeeklyWindow[];
}): Promise<Availability> {
  return apiRequest<Availability>('/me/availability', { method: 'PUT', body: input, auth });
}

/** GET /me/availability/exceptions: upcoming time off. */
export const listOwnExceptions = cache((): Promise<AvailabilityException[]> =>
  apiRequest<AvailabilityException[]>('/me/availability/exceptions', { auth }),
);

export function createOwnException(input: {
  kind: ExceptionKind;
  startsAt: string;
  endsAt: string;
  reason?: string;
  /** Required (true) when booked classes fall inside; otherwise the API answers 409. */
  acknowledgeConflicts?: boolean;
}): Promise<AvailabilityException> {
  return apiRequest<AvailabilityException>('/me/availability/exceptions', {
    method: 'POST',
    body: input,
    auth,
  });
}

export function deleteOwnException(id: string): Promise<void> {
  return apiRequest<void>(`/me/availability/exceptions/${id}`, { method: 'DELETE', auth });
}

// ── Booking requests and bookings ───────────────────────────────────────────

export type RequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'WITHDRAWN';
export type BookingType = 'HOURLY' | 'MONTHLY' | 'TRIAL' | 'CUSTOM' | 'REVISION';
export type BookingStatus =
  'AWAITING_PAYMENT' | 'CONFIRMED' | 'PAST_DUE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
export type Specialization = 'QAIDA' | 'NAZRA' | 'TAJWEED' | 'HIFZ' | 'REVISION';
export type LearnerLevel = 'BEGINNER' | 'ELEMENTARY' | 'INTERMEDIATE' | 'ADVANCED';

interface PackageRef {
  id: string;
  key: string;
  name: string;
  nameUr: string | null;
  type: BookingType;
}

export interface BookingRequest {
  id: string;
  status: RequestStatus;
  type: BookingType;
  specialization: Specialization;
  level: LearnerLevel;
  durationMinutes: number;
  timezone: string;
  startDate: string;
  weeklySlots: { weekday: number; startMinute: number }[];
  sessionStarts: string[];
  teacher: { id: string; displayName: string; photoUrl: string | null };
  student: { id: string; name: string };
  package: PackageRef;
  price: {
    currency: string;
    subtotalMinor: number;
    discountMinor: number;
    totalMinor: number;
    couponCode: string | null;
  };
  message: string | null;
  declineReason: string | null;
  expiresAt: string;
  respondedAt: string | null;
  createdAt: string;
  bookingId: string | null;
}

export interface TaughtBooking {
  id: string;
  status: BookingStatus;
  type: BookingType;
  specialization: Specialization;
  level: LearnerLevel;
  durationMinutes: number;
  sessionsPerWeek: number;
  timezone: string;
  weeklySlots: { weekday: number; startMinute: number }[];
  startDate: string;
  autoRenew: boolean;
  confirmedAt: string | null;
  cancelledAt: string | null;
  teacher: { id: string; displayName: string; photoUrl: string | null };
  student: { id: string; name: string };
  package: PackageRef;
  createdAt: string;
}

/** GET /bookings/requests/incoming (Ustad). */
export function listIncomingRequests(query: {
  status?: RequestStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<BookingRequest>> {
  return apiRequest<Page<BookingRequest>>('/bookings/requests/incoming', { auth, query });
}

export function acceptRequest(id: string): Promise<BookingRequest> {
  return apiRequest<BookingRequest>(`/bookings/requests/${id}/accept`, { method: 'POST', auth });
}

export function declineRequest(id: string, reason: string): Promise<BookingRequest> {
  return apiRequest<BookingRequest>(`/bookings/requests/${id}/decline`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

/** GET /bookings?as=ustad: bookings the caller teaches, newest first. */
export function listTaughtBookings(query: {
  status?: BookingStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<TaughtBooking>> {
  return apiRequest<Page<TaughtBooking>>('/bookings', { auth, query: { as: 'ustad', ...query } });
}

// ── Learner progress ────────────────────────────────────────────────────────

interface KindTotals {
  ayahs: number;
  surahsComplete: number;
  juzComplete: number;
  juzEquivalent: number;
  percent: number;
}

/** Includes attendance, skills, mistake trend and milestones (PRD §16) when the API sends them. */
export interface StudentProgress extends Partial<ProgressInsights> {
  studentId: string;
  memorization: KindTotals;
  revision: KindTotals;
  nazra: KindTotals;
  surahs: {
    surah: number;
    transliteration: string;
    nameArabic: string;
    ayahCount: number;
    memorized: number;
    revised: number;
    read: number;
    memorizedRanges: { fromAyah: number; toAyah: number }[];
  }[];
  assessmentsSubmitted: number;
  averages: {
    fluency: number | null;
    pronunciation: number | null;
    memorizationAccuracy: number | null;
    preparation: number | null;
    recitationMistakes: number | null;
    tajweedMistakes: number | null;
    hesitations: number | null;
    teacherPrompts: number | null;
  };
  recentAssessments: AssessmentBrief[];
}

/** GET /students/:id/progress (the learner's Ustad may read it). */
export function getStudentProgress(studentId: string): Promise<StudentProgress> {
  return apiRequest<StudentProgress>(`/students/${studentId}/progress`, { auth });
}

/** GET /students/:id/assignments */
export function listStudentAssignments(
  studentId: string,
  query: { status?: Assignment['status']; cursor?: string; limit?: number } = {},
): Promise<Page<Assignment>> {
  return apiRequest<Page<Assignment>>(`/students/${studentId}/assignments`, { auth, query });
}

// ── Rate proposals (PRD §6, §9, §17) ────────────────────────────────────────

export type ProposalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';

export interface RateProposal {
  id: string;
  teacherId: string;
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  currency: string;
  note: string | null;
  status: ProposalStatus;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

/** GET /me/teacher-profile/rate-proposals, newest first. */
export function listRateProposals(
  query: { status?: ProposalStatus; cursor?: string; limit?: number } = {},
): Promise<Page<RateProposal>> {
  return apiRequest<Page<RateProposal>>('/me/teacher-profile/rate-proposals', { auth, query });
}

/**
 * POST /me/teacher-profile/rate-proposals: the full proposed rates; `null`
 * means the package type is not offered. An admin approves or rejects.
 */
export function proposeRates(input: {
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  note?: string;
}): Promise<RateProposal> {
  return apiRequest<RateProposal>('/me/teacher-profile/rate-proposals', {
    method: 'POST',
    body: input,
    auth,
  });
}

export function withdrawRateProposal(id: string): Promise<RateProposal> {
  return apiRequest<RateProposal>(`/me/teacher-profile/rate-proposals/${id}/withdraw`, {
    method: 'POST',
    auth,
  });
}
