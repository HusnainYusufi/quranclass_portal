import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { apiRequest } from './client';
import {
  CRITERIA,
  DEFAULT_INTERVIEW_SCORING,
  type AdminApplication,
  type AdminTeacher,
  type ApplicationStatus,
  type ApplicationSummary,
  type ApproveTeacherInput,
  type AssessmentInput,
  type FeatureFlag,
  type Interview,
  type InterviewScoring,
  type Page,
  type ScheduleInterviewInput,
  type SystemSetting,
  type TeacherStatus,
  type VerificationResult,
  type VerificationType,
} from './types';

const auth = 'required' as const;
const apps = '/admin/teacher-applications';

export function listApplications(query: {
  status?: ApplicationStatus;
  /** The applicant's display name, or their name, email or phone. */
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<ApplicationSummary>> {
  return apiRequest<Page<ApplicationSummary>>(apps, { query, auth });
}

export function getAdminApplication(id: string): Promise<AdminApplication> {
  return apiRequest<AdminApplication>(`${apps}/${id}`, { auth });
}

export function startReview(id: string): Promise<AdminApplication> {
  return apiRequest<AdminApplication>(`${apps}/${id}/start-review`, { method: 'POST', auth });
}

export function requestDocuments(id: string, note: string): Promise<AdminApplication> {
  return apiRequest<AdminApplication>(`${apps}/${id}/request-documents`, {
    method: 'POST',
    body: { note },
    auth,
  });
}

export function recordCheck(
  id: string,
  type: VerificationType,
  input: { result: VerificationResult; notes?: string },
): Promise<AdminApplication> {
  return apiRequest<AdminApplication>(`${apps}/${id}/checks/${type}`, {
    method: 'PUT',
    body: input,
    auth,
  });
}

export function reviewDocument(
  id: string,
  documentId: string,
  input: { status: 'ACCEPTED' | 'REJECTED'; note?: string },
): Promise<AdminApplication> {
  return apiRequest<AdminApplication>(`${apps}/${id}/documents/${documentId}/review`, {
    method: 'POST',
    body: input,
    auth,
  });
}

/** Audited: the API logs every document view. */
export function documentDownloadUrl(
  id: string,
  documentId: string,
): Promise<{ url: string; expiresInSeconds: number }> {
  return apiRequest(`${apps}/${id}/documents/${documentId}/download`, { auth });
}

/** Audited: the API logs every reveal. */
export function revealCnic(id: string): Promise<{ cnic: string }> {
  return apiRequest(`${apps}/${id}/cnic`, { auth });
}

export function rejectApplication(id: string, reason: string): Promise<AdminApplication> {
  return apiRequest<AdminApplication>(`${apps}/${id}/reject`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function scheduleInterview(input: ScheduleInterviewInput): Promise<Interview> {
  return apiRequest<Interview>('/admin/interviews', { method: 'POST', body: input, auth });
}

export function cancelInterview(id: string, reason: string): Promise<Interview> {
  return apiRequest<Interview>(`/admin/interviews/${id}/cancel`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function submitAssessment(id: string, input: AssessmentInput): Promise<Interview> {
  return apiRequest<Interview>(`/admin/interviews/${id}/assessment`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function listAdminTeachers(query: {
  status?: TeacherStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminTeacher>> {
  return apiRequest<Page<AdminTeacher>>('/admin/teachers', { query, auth });
}

export function approveTeacher(
  teacherId: string,
  input: ApproveTeacherInput,
): Promise<AdminTeacher> {
  return apiRequest<AdminTeacher>(`/admin/teachers/${teacherId}/approve`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function changeTeacherStatus(
  teacherId: string,
  action: 'suspend' | 'reinstate' | 'deactivate',
  reason?: string,
): Promise<AdminTeacher> {
  return apiRequest<AdminTeacher>(`/admin/teachers/${teacherId}/${action}`, {
    method: 'POST',
    body: action === 'reinstate' ? undefined : { reason },
    auth,
  });
}

export function listSettings(): Promise<SystemSetting[]> {
  return apiRequest<SystemSetting[]>('/admin/settings', { auth });
}

export function setSetting(key: string, value: unknown): Promise<SystemSetting> {
  return apiRequest<SystemSetting>(`/admin/settings/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: { value },
    auth,
  });
}

export function listFeatureFlags(): Promise<FeatureFlag[]> {
  return apiRequest<FeatureFlag[]>('/admin/feature-flags', { auth });
}

export function setFeatureFlag(key: string, enabled: boolean): Promise<FeatureFlag> {
  return apiRequest<FeatureFlag>(`/admin/feature-flags/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: { enabled },
    auth,
  });
}

/**
 * The interview scoring setting, or the PRD defaults when the viewer cannot
 * read settings (it needs `settings.manage`) or the API does not answer.
 */
export async function getInterviewScoring(canReadSettings: boolean): Promise<InterviewScoring> {
  if (!canReadSettings) return DEFAULT_INTERVIEW_SCORING;
  try {
    const settings = await listSettings();
    const value = settings.find((setting) => setting.key === 'teachers.interviewScoring')?.value;
    return isScoring(value) ? value : DEFAULT_INTERVIEW_SCORING;
  } catch (error) {
    unstable_rethrow(error);
    return DEFAULT_INTERVIEW_SCORING;
  }
}

function isScoring(value: unknown): value is InterviewScoring {
  if (typeof value !== 'object' || value === null) return false;
  const { weights, thresholds } = value as Partial<InterviewScoring>;
  return (
    typeof weights === 'object' &&
    weights !== null &&
    CRITERIA.every((criterion) => typeof weights[criterion] === 'number') &&
    typeof thresholds?.certified === 'number' &&
    typeof thresholds.advanced === 'number' &&
    typeof thresholds.expert === 'number'
  );
}
