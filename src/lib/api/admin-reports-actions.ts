import 'server-only';
import { apiRequest } from './client';

/** POST /admin/teachers/:id/quality/recompute (teachers.manage). */
export function recomputeTeacherQuality(teacherId: string): Promise<unknown> {
  return apiRequest(`/admin/teachers/${encodeURIComponent(teacherId)}/quality/recompute`, {
    method: 'POST',
    auth: 'required',
  });
}

/** POST /admin/support/tickets/:id/complaint-outcome: record or clear the finding. */
export function setComplaintOutcome(
  ticketId: string,
  body: { outcome: 'VERIFIED' | 'NOT_VERIFIED' | null; note?: string },
): Promise<unknown> {
  return apiRequest(`/admin/support/tickets/${encodeURIComponent(ticketId)}/complaint-outcome`, {
    method: 'POST',
    body,
    auth: 'required',
  });
}
