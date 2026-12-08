import 'server-only';
import { apiSend } from './bookings';
import { apiRequest } from './client';
import type { Page } from './types';
import type {
  ChangeRequest,
  CreateChangeRequestInput,
  InterviewJoinToken,
  InterviewRoom,
  ProposalStatus,
  TaughtLearner,
} from './ustad-lifecycle-shared';

const auth = 'required' as const;

// ── Interview room (PRD §6) ─────────────────────────────────────────────────

/** GET /interviews/:id: the applicant, the interviewer or approving staff; 404 otherwise. */
export function getInterviewRoom(id: string): Promise<InterviewRoom> {
  return apiRequest<InterviewRoom>(`/interviews/${id}`, { auth });
}

/** POST /interviews/:id/join-token: a 10-minute LiveKit token while the room is open. */
export function createInterviewJoinToken(id: string): Promise<InterviewJoinToken> {
  return apiRequest<InterviewJoinToken>(`/interviews/${id}/join-token`, {
    method: 'POST',
    auth,
  });
}

// ── Own change requests (PRD §6, §17) ───────────────────────────────────────

const changes = '/me/teacher-profile/change-requests';

/** POST: idempotent, so a retried submit never files the request twice. */
export function createChangeRequest(
  body: CreateChangeRequestInput,
  idempotencyKey: string,
): Promise<ChangeRequest> {
  return apiSend<ChangeRequest>(changes, {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function listOwnChangeRequests(
  query: { status?: ProposalStatus; cursor?: string; limit?: number } = {},
): Promise<Page<ChangeRequest>> {
  return apiRequest<Page<ChangeRequest>>(changes, { query: { limit: 20, ...query }, auth });
}

export function withdrawChangeRequest(id: string): Promise<ChangeRequest> {
  return apiRequest<ChangeRequest>(`${changes}/${id}/withdraw`, { method: 'POST', auth });
}

// ── Learners (PRD §17 UST-02) ───────────────────────────────────────────────

/**
 * GET /me/students: current learners first, then former ones. Progress of a
 * former learner stays readable only for `teachers.formerStudentAccessDays`.
 */
export async function listTaughtLearners(): Promise<TaughtLearner[]> {
  const page = await apiRequest<{ items: TaughtLearner[] }>('/me/students', { auth });
  return page.items;
}
