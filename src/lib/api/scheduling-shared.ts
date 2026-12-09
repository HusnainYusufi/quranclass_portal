/**
 * Client-safe shapes and constants for agreement previews, weekly schedule
 * changes, learner time off and class conflicts. They mirror the backend
 * contracts in `src/modules/booking/schedule.contracts.ts` and
 * `src/modules/scheduling/scheduling.contracts.ts`.
 */

export interface WeeklySlotInput {
  /** ISO weekday: 1 = Monday … 7 = Sunday. */
  weekday: number;
  /** Minutes from local midnight. */
  startMinute: number;
}

/** What a booking would carry, before anyone commits. Nothing is stored. */
export interface AgreementPreview {
  /** The agreement version new bookings accept today. */
  version: string;
  /** Same shape as the agreement snapshot; `payment.dueBy` is null until the Ustad accepts. */
  terms: Record<string, unknown>;
}

export const SCHEDULE_CHANGE_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
  'EXPIRED',
] as const;
export type ScheduleChangeStatus = (typeof SCHEDULE_CHANGE_STATUSES)[number];

export interface ScheduleChange {
  id: string;
  bookingId: string;
  status: ScheduleChangeStatus;
  weeklySlots: WeeklySlotInput[];
  /** The booking's zone; weekly times are wall times in it. */
  timezone: string;
  effectiveFrom: string;
  reason: string | null;
  requestedBy: 'USTAD' | 'LEARNER';
  mine: boolean;
  canRespond: boolean;
  movedCount: number | null;
  declineReason: string | null;
  respondedAt: string | null;
  expiresAt: string;
  createdAt: string;
  /** While pending: the classes that would move, and a problem code if it no longer applies. */
  preview: {
    moves: { sessionId: string; from: string; to: string }[];
    problem: string | null;
  } | null;
}

export const CONFLICT_SOURCES = ['TIME_OFF', 'HOLIDAY', 'LEARNER_TIME_OFF'] as const;
export type ConflictSource = (typeof CONFLICT_SOURCES)[number];

/** A booked class that falls in time off or a holiday. */
export interface SessionConflict {
  sessionId: string;
  bookingId: string;
  startsAt: string;
  endsAt: string;
  status: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  source: ConflictSource;
}

export interface LearnerTimeOff {
  id: string;
  studentId: string;
  startsOn: string;
  endsOn: string;
  timezone: string;
  reason: string | null;
  createdAt: string;
}

/** Reads the `conflicts` list a 409 time-off or holiday problem carries. */
export function conflictsFrom(details: Record<string, unknown> | undefined): SessionConflict[] {
  const list = details?.conflicts;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is SessionConflict =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as SessionConflict).sessionId === 'string' &&
      typeof (item as SessionConflict).startsAt === 'string',
  );
}

export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];
