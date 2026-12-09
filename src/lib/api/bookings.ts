import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { getAuth } from '@/lib/auth/session';
import { serverEnv } from '@/lib/env';
import { apiRequest } from './client';
import { ApiProblemError, ApiUnavailableError, NotSignedInError } from './errors';
import type { LearnerLevel, Page, Problem, Specialization } from './types';
import type { ReportCategory } from './bookings-shared';
import type { CancellationReason } from './bookings-shared';
import type { EarlyEnd, SessionDispute } from './classroom-live-shared';
export { CANCELLATION_REASONS, type CancellationReason } from './bookings-shared';
export { REPORT_CATEGORIES, type ReportCategory } from './bookings-shared';

// ── Sending with headers ────────────────────────────────────────────────────

/**
 * Like `apiRequest`, but sends extra headers (an Idempotency-Key) and gives a
 * 429 without a code the stable code `too-many-requests`. Used for the
 * learner writes the API marks idempotent (bookings, payment proof, tickets).
 */
export async function apiSend<T>(
  path: string,
  options: {
    method?: 'POST' | 'PUT' | 'PATCH';
    body?: unknown;
    headers?: Record<string, string>;
    timeoutMs?: number;
  },
): Promise<T> {
  const session = await getAuth();
  if (!session) throw new NotSignedInError();
  const method = options.method ?? 'POST';
  const headers = new Headers({
    Accept: 'application/json, application/problem+json',
    Authorization: `Bearer ${session.accessToken}`,
    ...options.headers,
  });
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  const base = serverEnv().API_BASE_URL.replace(/\/+$/, '');
  const url = `${base}/${path.replace(/^\/+/, '')}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
  } catch (error) {
    unstable_rethrow(error);
    throw new ApiUnavailableError(`API request failed: ${method} ${path}`, { cause: error });
  }

  if (!response.ok) {
    let problem: Problem = {
      type: 'about:blank',
      title: response.statusText || 'Request failed',
      status: response.status,
    };
    if ((response.headers.get('content-type') ?? '').includes('json')) {
      try {
        const body = (await response.json()) as Partial<Problem>;
        if (typeof body.title === 'string') problem = { ...problem, ...body };
      } catch {
        // Keep the fallback.
      }
    }
    if (response.status === 429 && !problem.code)
      problem = { ...problem, code: 'too-many-requests' };
    throw new ApiProblemError(problem);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Turns a 429 without a code into `too-many-requests` for plain `apiRequest` calls. */
export async function withRateLimitCode<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof ApiProblemError && error.status === 429 && !error.problem.code) {
      throw new ApiProblemError({ ...error.problem, code: 'too-many-requests' });
    }
    throw error;
  }
}

// ── Catalogue and availability ──────────────────────────────────────────────

export const BOOKING_TYPES = ['HOURLY', 'MONTHLY', 'TRIAL', 'CUSTOM', 'REVISION'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

/** GET /packages */
export interface PackageView {
  id: string;
  key: string;
  name: string;
  nameUr: string | null;
  description: string | null;
  descriptionUr: string | null;
  type: BookingType;
  sessionsPerWeek: number;
  durationMinutes: number;
  sessionCount: number;
  fixedPriceMinor: number | null;
  active: boolean;
  sortOrder: number;
}

/** GET /teachers/:id/availability */
export interface FreeSlots {
  teacherId: string;
  timezone: string;
  durationMinutes: number;
  from: string;
  to: string;
  /** UTC start instants where a class of this length fits. */
  slots: string[];
}

export function listPackages(): Promise<PackageView[]> {
  return apiRequest<PackageView[]>('/packages');
}

/** Public free start times; the API starts no earlier than the minimum lead time. */
export function getFreeSlots(
  teacherId: string,
  query: { from?: string; to?: string; duration: number },
): Promise<FreeSlots> {
  return apiRequest<FreeSlots>(`/teachers/${teacherId}/availability`, { query });
}

// ── Quote and requests ──────────────────────────────────────────────────────

export interface WeeklySlot {
  /** ISO weekday: 1 = Monday … 7 = Sunday. */
  weekday: number;
  /** Minutes from local midnight. */
  startMinute: number;
}

interface PackageRef {
  id: string;
  key: string;
  name: string;
  nameUr: string | null;
  type: BookingType;
}

export interface QuoteView {
  package: PackageRef & { sessionsPerWeek: number };
  durationMinutes: number;
  sessionCount: number;
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  coupon: { code: string; valid: boolean; discountMinor: number; reason: string | null } | null;
}

export interface QuoteQuery {
  teacherId: string;
  packageId: string;
  studentId?: string;
  couponCode?: string;
}

export interface CreateBookingBody {
  teacherId: string;
  packageId: string;
  studentId?: string;
  specialization: Specialization;
  level?: LearnerLevel;
  timezone?: string;
  startDate?: string;
  weeklySlots?: WeeklySlot[];
  sessionStarts?: string[];
  couponCode?: string;
  message?: string;
}

export const REQUEST_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'WITHDRAWN',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

interface TeacherRef {
  id: string;
  displayName: string;
  photoUrl: string | null;
}

interface PersonRef {
  id: string;
  name: string;
}

export interface BookingRequestView {
  id: string;
  status: RequestStatus;
  type: BookingType;
  specialization: Specialization;
  level: LearnerLevel;
  durationMinutes: number;
  timezone: string;
  startDate: string;
  weeklySlots: WeeklySlot[];
  sessionStarts: string[];
  teacher: TeacherRef;
  student: PersonRef;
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

export function getQuote(query: QuoteQuery): Promise<QuoteView> {
  return apiRequest<QuoteView>('/bookings/quote', { auth: 'required', query: { ...query } });
}

/** POST /bookings with an Idempotency-Key, so a retried submit sends one request. */
export function createBookingRequest(
  body: CreateBookingBody,
  idempotencyKey: string,
): Promise<BookingRequestView> {
  return apiSend<BookingRequestView>('/bookings', {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function listMyRequests(
  query: { status?: RequestStatus; cursor?: string; limit?: number } = {},
): Promise<Page<BookingRequestView>> {
  return apiRequest<Page<BookingRequestView>>('/bookings/requests', {
    auth: 'required',
    query: { limit: 20, ...query },
  });
}

export function getRequest(id: string): Promise<BookingRequestView> {
  return apiRequest<BookingRequestView>(`/bookings/requests/${id}`, { auth: 'required' });
}

export function withdrawRequest(id: string): Promise<BookingRequestView> {
  return apiRequest<BookingRequestView>(`/bookings/requests/${id}/withdraw`, {
    method: 'POST',
    auth: 'required',
  });
}

// ── Bookings ────────────────────────────────────────────────────────────────

export const BOOKING_STATUSES = [
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'PAST_DUE',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const INVOICE_STATUSES = [
  'UNPAID',
  'PENDING_VERIFICATION',
  'PAID',
  'OVERDUE',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'DISPUTED',
  'VOID',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export type CancellationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
export type PeriodStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED';

export interface BookingSummaryView {
  id: string;
  status: BookingStatus;
  type: BookingType;
  specialization: Specialization;
  level: LearnerLevel;
  durationMinutes: number;
  sessionsPerWeek: number;
  timezone: string;
  weeklySlots: WeeklySlot[];
  startDate: string;
  autoRenew: boolean;
  holdExpiresAt: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  teacher: TeacherRef;
  student: PersonRef;
  package: PackageRef;
  createdAt: string;
}

export interface BookingPeriod {
  id: string;
  sequence: number;
  startsOn: string;
  endsOn: string;
  sessionCount: number;
  priceMinor: number;
  currency: string;
  status: PeriodStatus;
  invoice: {
    id: string;
    number: string;
    status: InvoiceStatus;
    totalMinor: number;
    discountMinor: number;
    dueAt: string;
  } | null;
}

export type BookingNextAction = 'ACCEPT_AGREEMENT' | 'PAY' | 'AWAIT_VERIFICATION';

export interface BookingDetailView extends BookingSummaryView {
  requestId: string;
  myRole: 'PAYER' | 'LEARNER' | 'USTAD' | 'STAFF';
  periods: BookingPeriod[];
  agreement: {
    id: string;
    version: string;
    payerAcceptedAt: string | null;
    ustadAcceptedAt: string | null;
  } | null;
  sessions: {
    tentative: number;
    upcoming: number;
    completed: number;
    missed: number;
    cancelled: number;
    nextStartsAt: string | null;
  };
  pendingCancellation: {
    id: string;
    status: CancellationStatus;
    reasonCategory: CancellationReason;
    createdAt: string;
  } | null;
  nextAction: BookingNextAction | null;
  cancelReason: string | null;
}

export interface AgreementView {
  id: string;
  bookingId: string;
  version: string;
  terms: Record<string, unknown>;
  acceptances: { party: 'PAYER' | 'USTAD'; userId: string; acceptedAt: string }[];
  needsMyAcceptance: boolean;
  createdAt: string;
}

export interface CancellationView {
  id: string;
  bookingId: string;
  status: CancellationStatus;
  reasonCategory: CancellationReason;
  details: string;
  requestedById: string;
  refundMinor: number | null;
  outcome: Record<string, unknown> | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export function listMyBookings(
  query: { status?: BookingStatus; cursor?: string; limit?: number } = {},
): Promise<Page<BookingSummaryView>> {
  return apiRequest<Page<BookingSummaryView>>('/bookings', {
    auth: 'required',
    query: { as: 'learner', limit: 20, ...query },
  });
}

export function getBooking(id: string): Promise<BookingDetailView> {
  return apiRequest<BookingDetailView>(`/bookings/${id}`, { auth: 'required' });
}

export function getAgreement(bookingId: string): Promise<AgreementView> {
  return apiRequest<AgreementView>(`/bookings/${bookingId}/agreement`, { auth: 'required' });
}

export function acceptAgreement(bookingId: string): Promise<AgreementView> {
  return apiRequest<AgreementView>(`/bookings/${bookingId}/agreement/accept`, {
    method: 'POST',
    auth: 'required',
  });
}

export function setAutoRenew(bookingId: string, enabled: boolean): Promise<BookingDetailView> {
  return apiRequest<BookingDetailView>(`/bookings/${bookingId}/auto-renew`, {
    method: 'POST',
    body: { enabled },
    auth: 'required',
  });
}

export function requestCancellation(
  bookingId: string,
  body: { reasonCategory: CancellationReason; details: string },
  idempotencyKey: string,
): Promise<CancellationView> {
  return apiSend<CancellationView>(`/bookings/${bookingId}/cancel-request`, {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function withdrawCancellation(id: string): Promise<CancellationView> {
  return apiRequest<CancellationView>(`/bookings/cancellations/${id}/withdraw`, {
    method: 'POST',
    auth: 'required',
  });
}

// ── Classes (sessions) ──────────────────────────────────────────────────────

export const SESSION_STATUSES = [
  'TENTATIVE',
  'SCHEDULED',
  'WAITING_FOR_USTAD',
  'WAITING_FOR_STUDENT',
  'IN_PROGRESS',
  'COMPLETED',
  'STUDENT_NO_SHOW',
  'USTAD_NO_SHOW',
  'BOTH_ABSENT',
  'INTERRUPTED',
  'RESCHEDULED',
  'CANCELLED',
  'UNDER_REVIEW',
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];
export type SessionKind = 'REGULAR' | 'TRIAL' | 'REPLACEMENT' | 'REVISION';
export type ClassRole = 'USTAD' | 'STUDENT' | 'GUARDIAN';
export type RescheduleStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';

export interface RescheduleView {
  id: string;
  sessionId: string;
  proposedStartsAt: string;
  reason: string | null;
  status: RescheduleStatus;
  requestedByMe: boolean;
  mode: 'move' | 'replacement';
  newSessionId: string | null;
  respondedAt: string | null;
  createdAt: string;
}

export interface AttendanceView {
  teacherJoinedAt: string | null;
  studentJoinedAt: string | null;
  teacherLateSeconds: number | null;
  studentLateSeconds: number | null;
  overlapSeconds: number | null;
  interruptions: number;
  startedAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  finalizedAt: string | null;
}

export interface SessionView {
  id: string;
  bookingId: string;
  kind: SessionKind;
  status: SessionStatus;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  role: ClassRole;
  teacher: TeacherRef;
  student: { id: string; fullName: string };
  joinOpensAt: string;
  joinClosesAt: string;
  canJoin: boolean;
  replacesSessionId: string | null;
  attendance: AttendanceView | null;
  cancelReason: string | null;
  pendingReschedule: RescheduleView | null;
  monitoringNotice: true;
  observerPresent: boolean | null;
  earlyEnd: EarlyEnd | null;
  dispute: SessionDispute | null;
  /** Until when the viewer may dispute the outcome; null when they cannot. */
  disputeUntil: string | null;
}

export async function listUpcomingClasses(limit = 20): Promise<SessionView[]> {
  const page = await apiRequest<{ items: SessionView[] }>('/classes/upcoming', {
    auth: 'required',
    query: { limit },
  });
  return page.items;
}

/** GET /classes?from&to: at most 62 days. */
export async function listClasses(from: string, to: string): Promise<SessionView[]> {
  const page = await apiRequest<{ items: SessionView[] }>('/classes', {
    auth: 'required',
    query: { from, to },
  });
  return page.items;
}

export function getClass(id: string): Promise<SessionView> {
  return apiRequest<SessionView>(`/classes/${id}`, { auth: 'required' });
}

export async function listReschedules(sessionId: string): Promise<RescheduleView[]> {
  const page = await apiRequest<{ items: RescheduleView[] }>(`/classes/${sessionId}/reschedules`, {
    auth: 'required',
  });
  return page.items;
}

export function proposeReschedule(
  sessionId: string,
  body: { proposedStartsAt: string; reason?: string },
): Promise<RescheduleView> {
  return withRateLimitCode(
    apiRequest<RescheduleView>(`/classes/${sessionId}/reschedules`, {
      method: 'POST',
      body,
      auth: 'required',
    }),
  );
}

export function answerReschedule(
  id: string,
  answer: 'accept' | 'decline' | 'cancel',
): Promise<RescheduleView> {
  return apiRequest<RescheduleView>(`/reschedule-requests/${id}/${answer}`, {
    method: 'POST',
    auth: 'required',
  });
}

export function reportClass(
  sessionId: string,
  body: { category: ReportCategory; details: string },
): Promise<{ ticketId: string; number: string }> {
  return withRateLimitCode(
    apiRequest<{ ticketId: string; number: string }>(`/classes/${sessionId}/report`, {
      method: 'POST',
      body,
      auth: 'required',
    }),
  );
}
