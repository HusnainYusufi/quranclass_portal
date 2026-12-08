import 'server-only';
import { apiSend } from './bookings';
import type { CreateBookingBody } from './bookings';
import { apiRequest } from './client';
import type {
  AgreementPreview,
  LearnerTimeOff,
  ScheduleChange,
  SessionConflict,
  WeeklySlotInput,
} from './scheduling-shared';
export * from './scheduling-shared';

const auth = 'required' as const;

// ── Agreement previews (PRD §8) ─────────────────────────────────────────────

/** POST /bookings/agreement-preview: the terms a request would lead to, before it is sent. */
export function previewNewAgreement(body: CreateBookingBody): Promise<AgreementPreview> {
  return apiRequest<AgreementPreview>('/bookings/agreement-preview', {
    method: 'POST',
    body,
    auth,
  });
}

/** GET /bookings/requests/:id/agreement-preview: what accepting this request now would create. */
export function previewRequestAgreement(requestId: string): Promise<AgreementPreview> {
  return apiRequest<AgreementPreview>(`/bookings/requests/${requestId}/agreement-preview`, {
    auth,
  });
}

/**
 * POST /bookings/requests/:id/accept with the agreement version the Ustad
 * read; the API refuses (`agreement-version-changed`) if it changed since.
 */
export function acceptRequestWithAgreement(
  requestId: string,
  agreementVersion: string,
): Promise<{ id: string; bookingId: string | null }> {
  return apiRequest<{ id: string; bookingId: string | null }>(
    `/bookings/requests/${requestId}/accept`,
    { method: 'POST', body: { agreementVersion }, auth },
  );
}

// ── Weekly schedule changes ─────────────────────────────────────────────────

export async function listScheduleChanges(bookingId: string): Promise<ScheduleChange[]> {
  const page = await apiRequest<{ items: ScheduleChange[] }>(
    `/bookings/${bookingId}/schedule-changes`,
    { auth },
  );
  return page.items;
}

export function proposeScheduleChange(
  bookingId: string,
  body: { weeklySlots: WeeklySlotInput[]; effectiveFrom: string; reason?: string },
  idempotencyKey: string,
): Promise<ScheduleChange> {
  return apiSend<ScheduleChange>(`/bookings/${bookingId}/schedule-changes`, {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function answerScheduleChange(
  changeId: string,
  answer: 'accept' | 'withdraw',
): Promise<ScheduleChange> {
  return apiRequest<ScheduleChange>(`/bookings/schedule-changes/${changeId}/${answer}`, {
    method: 'POST',
    auth,
  });
}

export function declineScheduleChange(changeId: string, reason: string): Promise<ScheduleChange> {
  return apiRequest<ScheduleChange>(`/bookings/schedule-changes/${changeId}/decline`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Learner time off ────────────────────────────────────────────────────────

export async function listLearnerTimeOff(studentId: string): Promise<LearnerTimeOff[]> {
  const page = await apiRequest<{ items: LearnerTimeOff[] }>(`/students/${studentId}/time-off`, {
    auth,
  });
  return page.items;
}

export function addLearnerTimeOff(
  studentId: string,
  body: { startsOn: string; endsOn: string; timezone?: string; reason?: string },
  idempotencyKey: string,
): Promise<{ timeOff: LearnerTimeOff; conflicts: SessionConflict[] }> {
  return apiSend<{ timeOff: LearnerTimeOff; conflicts: SessionConflict[] }>(
    `/students/${studentId}/time-off`,
    { body, headers: { 'Idempotency-Key': idempotencyKey } },
  );
}

export function removeLearnerTimeOff(studentId: string, timeOffId: string): Promise<void> {
  return apiRequest<void>(`/students/${studentId}/time-off/${timeOffId}`, {
    method: 'DELETE',
    auth,
  });
}

// ── Ustad conflicts ─────────────────────────────────────────────────────────

/** GET /me/availability/conflicts: booked classes inside the Ustad's time off or holidays. */
export async function listOwnConflicts(): Promise<SessionConflict[]> {
  const page = await apiRequest<{ items: SessionConflict[] }>('/me/availability/conflicts', {
    auth,
  });
  return page.items;
}
