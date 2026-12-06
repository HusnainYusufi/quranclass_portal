import 'server-only';
import { cache } from 'react';
import { apiRequest } from './client';
import type { LearnerLevel, Page, Specialization } from './types';
import type { LessonType } from './admin-learning-shared';
export { LESSON_TYPES, type LessonType } from './admin-learning-shared';

/**
 * Academic administration (backend `learning` module, PRD §13 to §15):
 * curricula and their review, assessment review, certificates. Quranic text
 * is never stored or shown; lessons carry surah and ayah references only.
 */

export const CURRICULUM_STATUSES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const;
export type CurriculumStatus = (typeof CURRICULUM_STATUSES)[number];

export const ASSESSMENT_STATUSES = ['DRAFT', 'SUBMITTED'] as const;
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export const ASSESSMENT_RESULTS = [
  'PASSED',
  'REPEAT_PARTIAL',
  'REPEAT_COMPLETE',
  'ADDITIONAL_ASSESSMENT',
] as const;
export type AssessmentResult = (typeof ASSESSMENT_RESULTS)[number];

export const MISTAKE_KINDS = ['RECITATION', 'TAJWEED', 'HESITATION', 'PROMPT'] as const;
export type MistakeKind = (typeof MISTAKE_KINDS)[number];

export const CERTIFICATE_KINDS = [
  'QAIDA_COMPLETION',
  'NAZRA_COMPLETION',
  'TAJWEED_COMPLETION',
  'HIFZ_JUZ',
  'HIFZ_COMPLETE',
  'COURSE_COMPLETION',
] as const;
export type CertificateKind = (typeof CERTIFICATE_KINDS)[number];

export const CERTIFICATE_STATUSES = ['PENDING_APPROVAL', 'ISSUED', 'REJECTED', 'REVOKED'] as const;
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];

export interface Surah {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  transliteration: string;
  ayahCount: number;
  revelation: 'MECCAN' | 'MEDINAN';
}

export interface Lesson {
  id: string;
  sequence: number;
  title: string;
  titleUr: string | null;
  objectives: string | null;
  content: string | null;
  lessonType: LessonType;
  surahNumber: number | null;
  fromAyah: number | null;
  toAyah: number | null;
}

export interface LessonInput {
  title: string;
  titleUr?: string | null;
  objectives?: string | null;
  content?: string | null;
  lessonType: LessonType;
  surahNumber?: number | null;
  fromAyah?: number | null;
  toAyah?: number | null;
}

export interface CurriculumSummary {
  id: string;
  specialization: Specialization;
  level: LearnerLevel;
  title: string;
  titleUr: string | null;
  description: string | null;
  status: CurriculumStatus;
  lessonCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Curriculum extends CurriculumSummary {
  lessons: Lesson[];
}

export interface CurriculumInput {
  specialization: Specialization;
  level: LearnerLevel;
  title: string;
  titleUr?: string | null;
  description?: string | null;
}

export type CurriculumAction = 'submit' | 'archive' | 'restore' | 'approve' | 'request-changes';

export interface Mistake {
  surahNumber: number;
  ayahNumber: number;
  kind: MistakeKind;
  note: string | null;
}

export interface Assessment {
  id: string;
  sessionId: string;
  assignmentId: string | null;
  studentId: string;
  teacherId: string;
  status: AssessmentStatus;
  recitationMistakes: number;
  hesitations: number;
  tajweedMistakes: number;
  teacherPrompts: number;
  fluency: number | null;
  pronunciation: number | null;
  memorizationAccuracy: number | null;
  preparation: number | null;
  lessonType: LessonType | null;
  completedSurah: number | null;
  completedFromAyah: number | null;
  completedToAyah: number | null;
  result: AssessmentResult | null;
  homework: string | null;
  nextLesson: string | null;
  notes: string | null;
  supervisorNotes?: string | null;
  revision: number;
  submittedAt: string | null;
  mistakes: Mistake[];
  createdAt: string;
  updatedAt: string;
}

export interface Certificate {
  id: string;
  number: string;
  verificationCode: string;
  verifyUrl: string;
  studentId: string;
  studentName: string;
  teacherId: string | null;
  teacherName: string | null;
  kind: CertificateKind;
  title: string;
  details: Record<string, unknown> | null;
  status: CertificateStatus;
  approvedAt: string | null;
  issuedAt: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
}

const auth = 'required' as const;

/** Surah metadata (names and ayah counts, never text); public and stable. */
export const listSurahs = cache((): Promise<Surah[]> =>
  apiRequest<Surah[]>('/quran/surahs', { timeoutMs: 5_000 }),
);

// Curricula --------------------------------------------------------------------

export function listCurricula(query: {
  status?: CurriculumStatus;
  specialization?: Specialization;
  level?: LearnerLevel;
  cursor?: string;
  limit?: number;
}): Promise<Page<CurriculumSummary>> {
  return apiRequest<Page<CurriculumSummary>>('/admin/curricula', { query, auth });
}

export function getCurriculum(id: string): Promise<Curriculum> {
  return apiRequest<Curriculum>(`/admin/curricula/${id}`, { auth });
}

export function createCurriculum(input: CurriculumInput): Promise<Curriculum> {
  return apiRequest<Curriculum>('/admin/curricula', { method: 'POST', body: input, auth });
}

export function updateCurriculum(id: string, input: Partial<CurriculumInput>): Promise<Curriculum> {
  return apiRequest<Curriculum>(`/admin/curricula/${id}`, { method: 'PATCH', body: input, auth });
}

/** Review actions take an optional note; the others none. */
export function transitionCurriculum(
  id: string,
  action: CurriculumAction,
  note?: string,
): Promise<Curriculum> {
  const review = action === 'approve' || action === 'request-changes';
  return apiRequest<Curriculum>(`/admin/curricula/${id}/${action}`, {
    method: 'POST',
    body: review ? { note: note || null } : undefined,
    auth,
  });
}

export function addLesson(id: string, input: LessonInput): Promise<Curriculum> {
  return apiRequest<Curriculum>(`/admin/curricula/${id}/lessons`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function updateLesson(
  id: string,
  lessonId: string,
  input: Partial<LessonInput>,
): Promise<Curriculum> {
  return apiRequest<Curriculum>(`/admin/curricula/${id}/lessons/${lessonId}`, {
    method: 'PATCH',
    body: input,
    auth,
  });
}

export function removeLesson(id: string, lessonId: string): Promise<Curriculum> {
  return apiRequest<Curriculum>(`/admin/curricula/${id}/lessons/${lessonId}`, {
    method: 'DELETE',
    auth,
  });
}

export function reorderLessons(id: string, lessonIds: string[]): Promise<Curriculum> {
  return apiRequest<Curriculum>(`/admin/curricula/${id}/lessons/reorder`, {
    method: 'POST',
    body: { lessonIds },
    auth,
  });
}

// Assessments ------------------------------------------------------------------

export function listAdminAssessments(query: {
  status?: AssessmentStatus;
  teacherId?: string;
  studentId?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<Assessment>> {
  return apiRequest<Page<Assessment>>('/admin/assessments', { query, auth });
}

export function getAdminAssessment(id: string): Promise<Assessment> {
  return apiRequest<Assessment>(`/admin/assessments/${id}`, { auth });
}

/** Supervisor notes are staff-only; the family and the Ustad never see them. */
export function setSupervisorNotes(sessionId: string, notes: string | null): Promise<Assessment> {
  return apiRequest<Assessment>(`/classes/${sessionId}/assessment/supervisor-notes`, {
    method: 'PUT',
    body: { supervisorNotes: notes },
    auth,
  });
}

// Certificates -----------------------------------------------------------------

export function listAdminCertificates(query: {
  status?: CertificateStatus;
  studentId?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<Certificate>> {
  return apiRequest<Page<Certificate>>('/admin/certificates', { query, auth });
}

export function approveCertificate(id: string, academicAssessment?: string): Promise<Certificate> {
  return apiRequest<Certificate>(`/admin/certificates/${id}/approve`, {
    method: 'POST',
    body: academicAssessment ? { academicAssessment } : {},
    auth,
  });
}

export function decideCertificate(
  id: string,
  action: 'reject' | 'revoke',
  reason: string,
): Promise<Certificate> {
  return apiRequest<Certificate>(`/admin/certificates/${id}/${action}`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}
