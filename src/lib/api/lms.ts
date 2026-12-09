import 'server-only';
import { apiSend } from './bookings';
import type { Assignment, LessonType } from './classes';
import { apiRequest } from './client';
import type { CertificateKind, CertificateView } from './progress';
import type {
  AssessmentRevision,
  Bookmark,
  CurriculumOption,
  CurriculumProgressItem,
  CurriculumWithLessons,
  HifzExam,
  HifzExamKind,
  HifzExamStatus,
  JuzResult,
  MistakeHistoryItem,
  MushafEdition,
  MushafPage,
  Placement,
  RevisionCycle,
  RevisionDue,
  RevisionScope,
  RevisionTrack,
  RevisionView,
  StudentOverview,
} from './lms-shared';
import type { LearnerLevel, Page, Specialization } from './types';

/**
 * Lessons, revision, placement, Hifz exams, certificates requests and the
 * Quran reader (PRD §13–§16). Quranic text only ever comes from a verified,
 * licensed edition served by the API; the portal never holds any.
 */

const auth = 'required' as const;

/** A fresh key per user action, so a retried submit is applied once. */
function idempotencyKey(): string {
  return crypto.randomUUID();
}

// ── Overview and insights ───────────────────────────────────────────────────

export function getStudentOverview(studentId: string, tz?: string): Promise<StudentOverview> {
  return apiRequest<StudentOverview>(`/students/${studentId}/overview`, {
    auth,
    query: { tz },
  });
}

export function listMistakeHistory(
  studentId: string,
  query: { surah?: number; kind?: string; cursor?: string; limit?: number } = {},
): Promise<Page<MistakeHistoryItem>> {
  return apiRequest<Page<MistakeHistoryItem>>(`/students/${studentId}/mistakes`, {
    auth,
    query: { limit: 20, ...query },
  });
}

export function getCurriculumProgress(
  studentId: string,
): Promise<{ items: CurriculumProgressItem[] }> {
  return apiRequest(`/students/${studentId}/curriculum-progress`, { auth });
}

// ── Lessons, homework and curricula ─────────────────────────────────────────

export function listLearnerAssignments(
  studentId: string,
  query: {
    status?: 'ASSIGNED' | 'COMPLETED' | 'CANCELLED';
    kind?: 'homework' | 'class';
    cursor?: string;
    limit?: number;
  } = {},
): Promise<Page<Assignment>> {
  return apiRequest<Page<Assignment>>(`/students/${studentId}/assignments`, {
    auth,
    query: { limit: 20, ...query },
  });
}

export interface HomeworkInput {
  lessonType: LessonType;
  lessonId?: string | null;
  curriculumId?: string | null;
  juz?: number | null;
  surahNumber?: number | null;
  fromAyah?: number | null;
  toAyah?: number | null;
  page?: number | null;
  qaidaLesson?: number | null;
  qaidaPage?: number | null;
  tajweedTopic?: string | null;
  previousRevision?: string | null;
  instructions?: string | null;
  assignedFor: string;
}

export function createHomework(studentId: string, input: HomeworkInput): Promise<Assignment> {
  return apiRequest<Assignment>(`/students/${studentId}/assignments`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function updateHomework(id: string, input: Partial<HomeworkInput>): Promise<Assignment> {
  return apiRequest<Assignment>(`/assignments/${id}`, { method: 'PATCH', body: input, auth });
}

export function cancelHomework(id: string): Promise<Assignment> {
  return apiRequest<Assignment>(`/assignments/${id}/cancel`, { method: 'POST', auth });
}

export async function listPublishedCurricula(): Promise<CurriculumOption[]> {
  const page = await apiRequest<Page<CurriculumOption>>('/curricula', {
    auth,
    query: { limit: 50 },
  });
  return page.items;
}

export function getPublishedCurriculum(id: string): Promise<CurriculumWithLessons> {
  return apiRequest<CurriculumWithLessons>(`/curricula/${id}`, { auth });
}

export function listAssessmentRevisions(
  sessionId: string,
): Promise<{ items: AssessmentRevision[] }> {
  return apiRequest(`/classes/${sessionId}/assessment/revisions`, { auth });
}

// ── Revision schedule ───────────────────────────────────────────────────────

export function getRevision(studentId: string, tz?: string): Promise<RevisionView> {
  return apiRequest<RevisionView>(`/students/${studentId}/revision`, { auth, query: { tz } });
}

export function createRevisionTrack(
  studentId: string,
  input: {
    scope: RevisionScope;
    reference: number;
    cycle: RevisionCycle;
    intervalDays?: number;
    nextDueOn?: string;
  },
): Promise<RevisionTrack> {
  return apiSend<RevisionTrack>(`/students/${studentId}/revision-tracks`, {
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function updateRevisionTrack(
  id: string,
  input: { intervalDays?: number; nextDueOn?: string; active?: boolean },
): Promise<RevisionTrack> {
  return apiRequest<RevisionTrack>(`/revision-tracks/${id}`, {
    method: 'PATCH',
    body: input,
    auth,
  });
}

export function getRevisionDue(tz?: string): Promise<RevisionDue> {
  return apiRequest<RevisionDue>('/me/revision-due', { auth, query: { tz } });
}

// ── Placement ───────────────────────────────────────────────────────────────

export interface PlacementInput {
  specialization: Specialization;
  level: LearnerLevel;
  sessionId?: string | null;
  startingPoint?: string | null;
  qaidaLesson?: number | null;
  surahNumber?: number | null;
  fromAyah?: number | null;
  recommendedCurriculumId?: string | null;
  notes?: string | null;
}

export function listPlacements(studentId: string): Promise<{ items: Placement[] }> {
  return apiRequest(`/students/${studentId}/placements`, { auth });
}

export function createPlacement(studentId: string, input: PlacementInput): Promise<Placement> {
  return apiSend<Placement>(`/students/${studentId}/placements`, {
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

// ── Hifz exams ──────────────────────────────────────────────────────────────

export function listStudentHifzExams(studentId: string): Promise<{ items: HifzExam[] }> {
  return apiRequest(`/students/${studentId}/hifz-exams`, { auth });
}

export function getHifzExam(id: string): Promise<HifzExam> {
  return apiRequest<HifzExam>(`/hifz-exams/${id}`, { auth });
}

export function recordHifzResults(
  id: string,
  input: { results: JuzResult[]; notes?: string | null },
): Promise<HifzExam> {
  return apiRequest<HifzExam>(`/hifz-exams/${id}/results`, { method: 'POST', body: input, auth });
}

export function listHifzExams(
  query: { status?: HifzExamStatus; studentId?: string; cursor?: string; limit?: number } = {},
): Promise<Page<HifzExam>> {
  return apiRequest<Page<HifzExam>>('/admin/hifz-exams', { auth, query: { limit: 20, ...query } });
}

export function listExaminers(): Promise<{ items: { userId: string; fullName: string }[] }> {
  return apiRequest('/admin/hifz-exams/examiners', { auth });
}

export function scheduleHifzExam(input: {
  studentId: string;
  kind: HifzExamKind;
  juz?: number[];
  scheduledFor: string;
  examinerId: string;
  notes?: string | null;
}): Promise<HifzExam> {
  return apiSend<HifzExam>('/admin/hifz-exams', {
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function cancelHifzExam(id: string, reason: string): Promise<HifzExam> {
  return apiRequest<HifzExam>(`/admin/hifz-exams/${id}/cancel`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Certificates ────────────────────────────────────────────────────────────

export function requestCertificate(input: {
  studentId: string;
  kind: CertificateKind;
  title: string;
  hifzExamId?: string | null;
  details?: Record<string, string>;
}): Promise<CertificateView> {
  return apiRequest<CertificateView>('/certificates', { method: 'POST', body: input, auth });
}

// ── Quran reader and bookmarks ──────────────────────────────────────────────

/** Verified editions only; empty until a licensed text is imported and verified. */
export function listEditions(): Promise<{ items: MushafEdition[] }> {
  return apiRequest('/quran/editions', { auth: 'none' });
}

export function getMushafPage(edition: string, page: number): Promise<MushafPage> {
  return apiRequest<MushafPage>(`/quran/editions/${encodeURIComponent(edition)}/pages/${page}`, {
    auth: 'none',
  });
}

export function listBookmarks(studentId: string): Promise<{ items: Bookmark[] }> {
  return apiRequest(`/students/${studentId}/bookmarks`, { auth });
}

export function addBookmark(
  studentId: string,
  input: { surahNumber: number; ayahNumber: number; label?: string | null },
): Promise<Bookmark> {
  return apiRequest<Bookmark>(`/students/${studentId}/bookmarks`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function removeBookmark(id: string): Promise<void> {
  return apiRequest<void>(`/bookmarks/${id}`, { method: 'DELETE', auth });
}

/** Staff: every edition, including ones still waiting for verification. */
export function listAllEditions(): Promise<{ items: MushafEdition[] }> {
  return apiRequest('/admin/mushaf-editions', { auth });
}

export function setEditionStatus(
  id: string,
  action: 'verify' | 'withdraw',
  notes: string | null,
): Promise<MushafEdition> {
  return apiRequest<MushafEdition>(`/admin/mushaf-editions/${id}/${action}`, {
    method: 'POST',
    body: { notes },
    auth,
  });
}
