import 'server-only';
import { apiRequest } from './client';
import type { AdminTeacher, Interview, Page } from './types';
import type {
  AdminChangeRequest,
  AdminInterview,
  AdminRateProposal,
  AdminTeacherDetail,
  ChangeKind,
  ProposalStatus,
  RerankInput,
  StaffOption,
  TeacherQuality,
} from './ustad-lifecycle-shared';

const auth = 'required' as const;

// ── One Ustad (PRD §6, §17, §20) ────────────────────────────────────────────

/** GET /admin/teachers/:id: profile, rank history and pending counts. */
export function getAdminTeacher(id: string): Promise<AdminTeacherDetail> {
  return apiRequest<AdminTeacherDetail>(`/admin/teachers/${id}`, { auth });
}

/** GET /admin/teachers/:id/quality: the inputs of a quality review. */
export function getTeacherQuality(id: string, windowDays = 90): Promise<TeacherQuality> {
  return apiRequest<TeacherQuality>(`/admin/teachers/${id}/quality`, {
    query: { windowDays },
    auth,
  });
}

/** POST /admin/teachers/:id/rank: kept in rank history and audited. */
export function rerankTeacher(id: string, input: RerankInput): Promise<AdminTeacher> {
  return apiRequest<AdminTeacher>(`/admin/teachers/${id}/rank`, {
    method: 'POST',
    body: input,
    auth,
  });
}

/** POST /admin/teachers/:id/safeguarding-suspend: immediate; classes are withdrawn. */
export function safeguardingSuspend(id: string, reason: string): Promise<AdminTeacher> {
  return apiRequest<AdminTeacher>(`/admin/teachers/${id}/safeguarding-suspend`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Rate proposals (PRD §17 UST-02, §40) ────────────────────────────────────

const proposals = '/admin/rate-proposals';

export function listRateProposals(query: {
  status?: ProposalStatus;
  teacherId?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminRateProposal>> {
  return apiRequest<Page<AdminRateProposal>>(proposals, { query, auth });
}

export function getRateProposal(id: string): Promise<AdminRateProposal> {
  return apiRequest<AdminRateProposal>(`${proposals}/${id}`, { auth });
}

/** The new rates apply to future bookings only. */
export function approveRateProposal(id: string, note?: string): Promise<AdminRateProposal> {
  return apiRequest<AdminRateProposal>(`${proposals}/${id}/approve`, {
    method: 'POST',
    body: note ? { note } : {},
    auth,
  });
}

export function rejectRateProposal(id: string, reason: string): Promise<AdminRateProposal> {
  return apiRequest<AdminRateProposal>(`${proposals}/${id}/reject`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Change requests (PRD §6, §17) ───────────────────────────────────────────

const changes = '/admin/teacher-change-requests';

export function listChangeRequests(query: {
  status?: ProposalStatus;
  kind?: ChangeKind;
  teacherId?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminChangeRequest>> {
  return apiRequest<Page<AdminChangeRequest>>(changes, { query, auth });
}

export function getChangeRequest(id: string): Promise<AdminChangeRequest> {
  return apiRequest<AdminChangeRequest>(`${changes}/${id}`, { auth });
}

/** A five-minute link; the API records who opened which file. */
export function changeFileUrl(
  id: string,
  fileId: string,
): Promise<{ url: string; expiresAt: string }> {
  return apiRequest(`${changes}/${id}/files/${fileId}/url`, { auth });
}

export function approveChangeRequest(id: string, note?: string): Promise<AdminChangeRequest> {
  return apiRequest<AdminChangeRequest>(`${changes}/${id}/approve`, {
    method: 'POST',
    body: note ? { note } : {},
    auth,
  });
}

export function rejectChangeRequest(id: string, reason: string): Promise<AdminChangeRequest> {
  return apiRequest<AdminChangeRequest>(`${changes}/${id}/reject`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Interview desk (PRD §6, §18) ────────────────────────────────────────────

export function listInterviews(query: {
  status?: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  interviewerId?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminInterview>> {
  return apiRequest<Page<AdminInterview>>('/admin/interviews', { query, auth });
}

/** POST /admin/interviews/:id/no-show: after the start time only. */
export function markInterviewNoShow(id: string, note?: string): Promise<Interview> {
  return apiRequest<Interview>(`/admin/interviews/${id}/no-show`, {
    method: 'POST',
    body: note ? { note } : {},
    auth,
  });
}

/** Active staff who may interview, for the interviewer picker. */
export async function listInterviewers(): Promise<StaffOption[]> {
  const page = await apiRequest<Page<StaffOption>>('/admin/staff-directory', {
    query: { permission: 'interviews.manage', limit: 50 },
    auth,
  });
  return page.items;
}
