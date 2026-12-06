import 'server-only';
import { cache } from 'react';
import { apiRequest } from './client';
import type {
  Application,
  ApplicationUpdate,
  Gender,
  NewQualification,
  OwnTeacherProfile,
  OwnTeacherProfileUpdate,
  PayoutAccountInput,
  UploadContentType,
  UploadedFile,
  UploadTicket,
} from './types';

const auth = 'required' as const;
const base = '/teacher-applications';

/** GET /teacher-applications/me: the caller's latest application (404 when none). */
export const getMyApplication = cache((): Promise<Application> =>
  apiRequest<Application>(`${base}/me`, { auth }),
);

export function startApplication(input: {
  displayName: string;
  gender: Gender;
}): Promise<Application> {
  return apiRequest<Application>(base, { method: 'POST', body: input, auth });
}

export function updateApplication(id: string, input: ApplicationUpdate): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}`, { method: 'PATCH', body: input, auth });
}

export function addQualification(id: string, input: NewQualification): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}/qualifications`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function removeQualification(id: string, qualificationId: string): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}/qualifications/${qualificationId}`, {
    method: 'DELETE',
    auth,
  });
}

export function attachDocument(
  id: string,
  input: { type: string; fileId: string },
): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}/documents`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function removeDocument(id: string, documentId: string): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}/documents/${documentId}`, {
    method: 'DELETE',
    auth,
  });
}

export function setPayoutAccount(id: string, input: PayoutAccountInput): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}/payout-account`, {
    method: 'PUT',
    body: input,
    auth,
  });
}

export function submitApplication(id: string): Promise<Application> {
  return apiRequest<Application>(`${base}/${id}/submit`, {
    method: 'POST',
    body: { acceptAgreement: true, acceptCodeOfConduct: true },
    auth,
  });
}

/** POST /files/uploads: a presigned PUT for a teacher document. */
export function createTeacherUpload(input: {
  contentType: UploadContentType;
  sizeBytes: number;
  fileName?: string;
}): Promise<UploadTicket> {
  return apiRequest<UploadTicket>('/files/uploads', {
    method: 'POST',
    body: { purpose: 'TEACHER_DOCUMENT', ...input },
    auth,
  });
}

/** POST /files/:id/complete: the API checks size and signature of what arrived. */
export function completeUpload(fileId: string): Promise<UploadedFile> {
  return apiRequest<UploadedFile>(`/files/${fileId}/complete`, {
    method: 'POST',
    auth,
    timeoutMs: 30_000,
  });
}

/** GET /me/teacher-profile (404 for users without an Ustad profile). */
export const getOwnTeacherProfile = cache((): Promise<OwnTeacherProfile> =>
  apiRequest<OwnTeacherProfile>('/me/teacher-profile', { auth }),
);

export function updateOwnTeacherProfile(
  input: OwnTeacherProfileUpdate,
): Promise<OwnTeacherProfile> {
  return apiRequest<OwnTeacherProfile>('/me/teacher-profile', {
    method: 'PATCH',
    body: input,
    auth,
  });
}

export function acceptTeacherAgreement(): Promise<OwnTeacherProfile> {
  return apiRequest<OwnTeacherProfile>('/me/teacher-profile/agreement', {
    method: 'POST',
    body: { acceptAgreement: true },
    auth,
  });
}
