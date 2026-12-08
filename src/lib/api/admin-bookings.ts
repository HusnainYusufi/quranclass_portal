import 'server-only';
import { apiRequest } from './client';
import type { InvoiceStatus } from './admin-finance';
import type { Page, Specialization } from './types';

/** Staff view of bookings, requests and cancellations (backend booking module, PRD §20). */

const auth = 'required' as const;

export const BOOKING_STATUSES = [
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'PAST_DUE',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_TYPES = ['HOURLY', 'MONTHLY', 'TRIAL', 'CUSTOM', 'REVISION'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const REQUEST_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'WITHDRAWN',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const CANCELLATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'] as const;
export type CancellationStatus = (typeof CANCELLATION_STATUSES)[number];

export const CANCELLATION_REASONS = [
  'SCHEDULE_CONFLICT',
  'TEACHER_ISSUE',
  'STUDENT_ISSUE',
  'FINANCIAL',
  'QUALITY',
  'TECHNICAL',
  'SAFEGUARDING',
  'OTHER',
] as const;
export type CancellationReason = (typeof CANCELLATION_REASONS)[number];

export const LEARNER_LEVELS = ['BEGINNER', 'ELEMENTARY', 'INTERMEDIATE', 'ADVANCED'] as const;
export type LearnerLevel = (typeof LEARNER_LEVELS)[number];

export type PeriodStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED';

export interface WeeklySlot {
  /** ISO weekday: 1 = Monday ... 7 = Sunday. */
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

interface TeacherRef {
  id: string;
  displayName: string;
  photoUrl: string | null;
}

export interface BookingSummary {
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
  student: { id: string; name: string };
  package: PackageRef;
  createdAt: string;
}

export interface BookingDetail extends BookingSummary {
  requestId: string;
  myRole: 'PAYER' | 'LEARNER' | 'USTAD' | 'STAFF';
  periods: {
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
  }[];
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
  nextAction: 'ACCEPT_AGREEMENT' | 'PAY' | 'AWAIT_VERIFICATION' | null;
  cancelReason: string | null;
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
  weeklySlots: WeeklySlot[];
  sessionStarts: string[];
  teacher: TeacherRef;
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

export interface Cancellation {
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

export interface CancellationPreview {
  cancellation: Cancellation;
  booking: BookingSummary;
  /** Classes from this time are cancelled; earlier ones stay due. */
  cutoff: string;
  estimatedSessions: number;
  /** Value of the paid classes that will not happen, before any fee. */
  estimatedRefundMinor: number;
  refundableBalanceMinor: number;
  /** The fee rate the booking's agreement fixed. */
  feeBasisPoints: number;
  /** Fee kept from the estimated refund; 0 when the Ustad's side or the platform is at fault. */
  estimatedFeeMinor: number;
  /** The most that can go back in cash; the rest only as class credit. */
  cashRefundableMinor: number;
  currency: string;
}

interface PageQuery {
  cursor?: string;
  limit?: number;
}

export function listAdminBookings(
  query: PageQuery & {
    status?: BookingStatus;
    teacherId?: string;
    studentId?: string;
    /** A payer's, learner's or Ustad's name, email or phone. */
    q?: string;
  },
): Promise<Page<BookingSummary>> {
  return apiRequest('/admin/bookings', { query: { ...query }, auth });
}

export function getAdminBooking(id: string): Promise<BookingDetail> {
  return apiRequest(`/admin/bookings/${encodeURIComponent(id)}`, { auth });
}

export function listAdminRequests(
  query: PageQuery & { status?: RequestStatus; teacherId?: string },
): Promise<Page<BookingRequest>> {
  return apiRequest('/admin/bookings/requests', { query: { ...query }, auth });
}

export function listCancellations(
  query: PageQuery & { status?: CancellationStatus },
): Promise<Page<Cancellation>> {
  return apiRequest('/admin/cancellations', { query: { ...query }, auth });
}

export function getCancellationPreview(id: string): Promise<CancellationPreview> {
  return apiRequest(`/admin/cancellations/${encodeURIComponent(id)}`, { auth });
}

export function approveCancellation(
  id: string,
  body: { refundMinor?: number; creditMinor?: number; waiveFee?: boolean; note?: string },
): Promise<Cancellation> {
  return apiRequest(`/admin/cancellations/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body,
    auth,
  });
}

export function rejectCancellation(id: string, note: string): Promise<Cancellation> {
  return apiRequest(`/admin/cancellations/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { note },
    auth,
  });
}
