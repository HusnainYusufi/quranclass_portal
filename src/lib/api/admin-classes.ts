import 'server-only';
import { apiRequest } from './client';
import type { DisputeReason, EarlyEnd } from './classroom-live-shared';
import type { Page } from './types';

/**
 * Staff side of classes (backend `classes` module, PRD §11, §12): the live
 * board, the session explorer, attendance decisions and emergency end.
 */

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

export const SESSION_KINDS = ['REGULAR', 'TRIAL', 'REPLACEMENT', 'REVISION'] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

/** Statuses an admin can decide (POST /admin/classes/:id/resolve). */
export const RESOLVABLE_STATUSES: readonly SessionStatus[] = [
  'UNDER_REVIEW',
  'BOTH_ABSENT',
  'INTERRUPTED',
];

export type BoardBucket = 'live' | 'waiting' | 'upcoming' | 'missed';

interface Parties {
  teacher: { id: string; displayName: string; photoUrl: string | null };
  student: { id: string; fullName: string };
}

export interface LiveBoardItem extends Parties {
  id: string;
  kind: SessionKind;
  status: SessionStatus;
  bucket: BoardBucket;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  connected: { ustad: boolean; student: boolean };
  /** Seconds since both parties first met in the room, at `generatedAt`. */
  liveSeconds: number | null;
  activeObservers: number;
}

export interface LiveBoard {
  generatedAt: string;
  refreshSeconds: number;
  items: LiveBoardItem[];
}

export interface Attendance {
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

export interface AdminSession extends Parties {
  id: string;
  bookingId: string;
  periodId: string | null;
  kind: SessionKind;
  status: SessionStatus;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  replacesSessionId: string | null;
  attendance: Attendance;
  cancelReason: string | null;
  cancelledAt: string | null;
  /** The Ustad ended the class from the room before its scheduled end. */
  earlyEnd: EarlyEnd | null;
  /** A participant disputed the outcome; resolve it like any class under review. */
  dispute: {
    disputedAt: string;
    disputedById: string;
    reason: DisputeReason;
    details: string;
    previousStatus: SessionStatus;
    ticketId: string | null;
  } | null;
  createdAt: string;
}

export interface ConnectionEvent {
  id: string;
  userId: string;
  role: 'USTAD' | 'STUDENT' | 'GUARDIAN' | 'OBSERVER';
  type: 'JOINED' | 'LEFT';
  occurredAt: string;
}

export interface MonitoringLog {
  id: string;
  sessionId: string;
  moderatorId: string;
  reason: string;
  notes: string | null;
  startedAt: string;
  endedAt: string | null;
  terminated: boolean;
}

export interface AdminReschedule {
  id: string;
  sessionId: string;
  proposedStartsAt: string;
  reason: string | null;
  status: string;
  mode: 'move' | 'replacement';
  newSessionId: string | null;
  respondedAt: string | null;
  createdAt: string;
  requestedById: string;
  respondedById: string | null;
}

export interface AdminSessionDetail extends AdminSession {
  connectionEvents: ConnectionEvent[];
  monitoringLogs: MonitoringLog[];
  reschedules: AdminReschedule[];
}

export interface QualityParticipant {
  userId: string;
  samples: number;
  avgRttMs: number | null;
  p95RttMs: number | null;
  avgJitterMs: number | null;
  avgPacketLossPercent: number | null;
  maxPacketLossPercent: number | null;
  audioOnlyPercent: number;
  lastQuality: string | null;
  firstSampleAt: string;
  lastSampleAt: string;
}

export interface QualitySummary {
  sessionId: string;
  participants: QualityParticipant[];
}

export interface SessionFilters {
  status?: SessionStatus;
  needsReview?: boolean;
  teacherId?: string;
  studentId?: string;
  bookingId?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

const auth = 'required' as const;

/** Polled by the board; the API skips throttling for this route. */
export function getLiveBoard(): Promise<LiveBoard> {
  return apiRequest<LiveBoard>('/admin/classes/live', { auth, timeoutMs: 6_000 });
}

export function listAdminSessions(filters: SessionFilters): Promise<Page<AdminSession>> {
  return apiRequest<Page<AdminSession>>('/admin/classes', { query: { ...filters }, auth });
}

export function getAdminSession(id: string): Promise<AdminSessionDetail> {
  return apiRequest<AdminSessionDetail>(`/admin/classes/${id}`, { auth });
}

export function getSessionQuality(id: string): Promise<QualitySummary> {
  return apiRequest<QualitySummary>(`/admin/classes/${id}/quality`, { auth });
}

/** Emergency end: closes the room and sends the class to review. */
export function terminateClass(id: string, reason: string): Promise<void> {
  return apiRequest<void>(`/admin/classes/${id}/terminate`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function resolveSession(
  id: string,
  /** RESTORE keeps a disputed class's original outcome. */
  input: {
    outcome: 'COMPLETED' | 'CANCELLED' | 'RESTORE';
    reason: string;
    /** With CANCELLED: return the class's paid share to the payer as class credit. */
    creditLearner?: boolean;
  },
): Promise<AdminSession> {
  return apiRequest<AdminSession>(`/admin/classes/${id}/resolve`, {
    method: 'POST',
    body: input,
    auth,
  });
}
