import 'server-only';
import { cache } from 'react';
import { apiRequest } from './client';
import type { ProgressInsights } from './lms-shared';
import type { Page } from './types';

// ── Quran reference (metadata only; no Quranic text is stored or shown) ────

export interface SurahMeta {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  transliteration: string;
  ayahCount: number;
  revelation: 'MECCAN' | 'MEDINAN';
}

export interface JuzMeta {
  number: number;
  startSurah: number;
  startAyah: number;
}

export const listSurahs = cache(() => apiRequest<SurahMeta[]>('/quran/surahs'));
export const listJuz = cache(() => apiRequest<JuzMeta[]>('/quran/juz'));

// ── Progress and lessons ────────────────────────────────────────────────────

export type LessonType =
  'SABAQ' | 'SABQI' | 'MANZIL' | 'QAIDA_LESSON' | 'NAZRA' | 'TAJWEED' | 'REVISION';
export type AssignmentStatus = 'ASSIGNED' | 'COMPLETED' | 'CANCELLED';
export type AssessmentResult =
  'PASSED' | 'REPEAT_PARTIAL' | 'REPEAT_COMPLETE' | 'ADDITIONAL_ASSESSMENT';

interface KindTotals {
  ayahs: number;
  surahsComplete: number;
  juzComplete: number;
  juzEquivalent: number;
  percent: number;
}

export interface AssessmentBrief {
  id: string;
  sessionId: string;
  teacherId: string;
  submittedAt: string | null;
  lessonType: LessonType | null;
  result: AssessmentResult | null;
  completedSurah: number | null;
  completedFromAyah: number | null;
  completedToAyah: number | null;
  qaidaLesson?: number | null;
  tajweedTopic?: string | null;
  fluency: number | null;
  pronunciation: number | null;
  memorizationAccuracy: number | null;
  preparation: number | null;
  recitationMistakes: number;
  tajweedMistakes: number;
  hesitations: number;
  teacherPrompts: number;
  homework: string | null;
  nextLesson: string | null;
}

export interface SurahProgress {
  surah: number;
  transliteration: string;
  nameArabic: string;
  ayahCount: number;
  memorized: number;
  revised: number;
  read: number;
  memorizedRanges: { fromAyah: number; toAyah: number }[];
}

export interface ProgressView extends Partial<ProgressInsights> {
  studentId: string;
  memorization: KindTotals;
  revision: KindTotals;
  nazra: KindTotals;
  surahs: SurahProgress[];
  assessmentsSubmitted: number;
  averages: {
    fluency: number | null;
    pronunciation: number | null;
    memorizationAccuracy: number | null;
    preparation: number | null;
    recitationMistakes: number | null;
    tajweedMistakes: number | null;
    hesitations: number | null;
    teacherPrompts: number | null;
  };
  recentAssessments: AssessmentBrief[];
}

export interface AssignmentView {
  id: string;
  sessionId: string | null;
  studentId: string;
  teacherId: string;
  lessonId: string | null;
  lessonTitle: string | null;
  lessonType: LessonType;
  juz: number | null;
  surahNumber: number | null;
  surahName: string | null;
  fromAyah: number | null;
  toAyah: number | null;
  page: number | null;
  lessonSequence?: number | null;
  curriculumId?: string | null;
  curriculumTitle?: string | null;
  curriculumLessonCount?: number | null;
  qaidaLesson?: number | null;
  qaidaPage?: number | null;
  tajweedTopic?: string | null;
  previousRevision: string | null;
  instructions: string | null;
  assignedFor: string;
  status: AssignmentStatus;
  createdAt: string;
}

export function getProgress(studentId: string): Promise<ProgressView> {
  return apiRequest<ProgressView>(`/students/${studentId}/progress`, { auth: 'required' });
}

export function listAssignments(
  studentId: string,
  query: { status?: AssignmentStatus; cursor?: string; limit?: number } = {},
): Promise<Page<AssignmentView>> {
  return apiRequest<Page<AssignmentView>>(`/students/${studentId}/assignments`, {
    auth: 'required',
    query: { limit: 10, ...query },
  });
}

// ── Certificates ────────────────────────────────────────────────────────────

export type CertificateKind =
  | 'QAIDA_COMPLETION'
  | 'NAZRA_COMPLETION'
  | 'TAJWEED_COMPLETION'
  | 'HIFZ_JUZ'
  | 'HIFZ_COMPLETE'
  | 'COURSE_COMPLETION';
export type CertificateStatus = 'PENDING_APPROVAL' | 'ISSUED' | 'REJECTED' | 'REVOKED';

export interface CertificateView {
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
  /** The academic authority who approved it. */
  approvedByName?: string | null;
  hifzExamId?: string | null;
  createdAt: string;
}

/** Public verification: only what proves the certificate (PRD §15). */
export interface CertificateVerification {
  number: string;
  studentName: string;
  teacherName: string | null;
  kind: CertificateKind;
  title: string;
  status: 'ISSUED' | 'REVOKED';
  issuedAt: string | null;
  revokedAt: string | null;
  /** The academic authority who approved it. */
  approvedByName?: string | null;
}

export function listStudentCertificates(
  studentId: string,
  query: { cursor?: string; limit?: number } = {},
): Promise<Page<CertificateView>> {
  return apiRequest<Page<CertificateView>>(`/students/${studentId}/certificates`, {
    auth: 'required',
    query: { limit: 20, ...query },
  });
}

export function getCertificate(id: string): Promise<CertificateView> {
  return apiRequest<CertificateView>(`/certificates/${id}`, { auth: 'required' });
}

export function verifyCertificate(code: string): Promise<CertificateVerification> {
  return apiRequest<CertificateVerification>(`/certificates/verify/${encodeURIComponent(code)}`);
}
