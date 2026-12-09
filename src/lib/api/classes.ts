import 'server-only';
import { cache } from 'react';
import { apiRequest } from './client';
import type { EarlyEnd, SessionDispute } from './classroom-live-shared';

/**
 * Live classes: sessions, the classroom join token, call quality, reschedules,
 * the class lesson and its assessment, and staff observation. Shapes mirror the
 * backend contracts in `src/modules/{classes,learning}/*.contracts.ts`.
 */

const auth = 'required' as const;

export const SESSION_STATUSES = [
  'TENTATIVE',
  'SCHEDULED',
  'WAITING_FOR_USTAD',
  'WAITING_FOR_STUDENT',
  'IN_PROGRESS',
  'COMPLETED',
  'STUDENT_NO_SHOW',
  'USTAD_NO_SHOW',
  'BOTH_ABSENT',
  'INTERRUPTED',
  'RESCHEDULED',
  'CANCELLED',
  'UNDER_REVIEW',
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Statuses in which the room may still open (the API decides the exact window). */
export const LIVE_STATUSES: readonly SessionStatus[] = [
  'SCHEDULED',
  'WAITING_FOR_USTAD',
  'WAITING_FOR_STUDENT',
  'IN_PROGRESS',
];

export type SessionKind = 'REGULAR' | 'TRIAL' | 'REPLACEMENT' | 'REVISION';
export type ClassRole = 'USTAD' | 'STUDENT' | 'GUARDIAN';
export type RescheduleStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';

export interface Attendance {
  teacherJoinedAt: string | null;
  studentJoinedAt: string | null;
  teacherLateSeconds: number | null;
  studentLateSeconds: number | null;
  overlapSeconds: number | null;
  interruptions: number;
  startedAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  finalizedAt: string | null;
}

export interface Reschedule {
  id: string;
  sessionId: string;
  proposedStartsAt: string;
  reason: string | null;
  status: RescheduleStatus;
  requestedByMe: boolean;
  mode: 'move' | 'replacement';
  newSessionId: string | null;
  respondedAt: string | null;
  createdAt: string;
}

export interface ClassSession {
  id: string;
  bookingId: string;
  kind: SessionKind;
  status: SessionStatus;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  role: ClassRole;
  teacher: { id: string; displayName: string; photoUrl: string | null };
  student: { id: string; fullName: string };
  joinOpensAt: string;
  joinClosesAt: string;
  canJoin: boolean;
  replacesSessionId: string | null;
  attendance: Attendance | null;
  cancelReason: string | null;
  pendingReschedule: Reschedule | null;
  monitoringNotice: true;
  observerPresent: boolean | null;
  /** Set when the Ustad ended the class before its scheduled end. */
  earlyEnd: EarlyEnd | null;
  dispute: SessionDispute | null;
  /** Until when the viewer may dispute the outcome; null when they cannot. */
  disputeUntil: string | null;
}

export interface JoinToken {
  url: string;
  token: string;
  room: string;
  identity: string;
  role: ClassRole;
  expiresAt: string;
  monitoringNotice: true;
  showObserverPresence: boolean;
  /** The Ustad always; the learner when classes.learnerScreenShare is on. */
  canShareScreen: boolean;
  chatEnabled: boolean;
}

export interface QualitySample {
  sampledAt: string;
  rttMs?: number;
  jitterMs?: number;
  /** Basis points: 250 = 2.5%. */
  packetLossBp?: number;
  audioBitrateKbps?: number;
  videoBitrateKbps?: number;
  quality?: 'excellent' | 'good' | 'poor' | 'lost';
  audioOnly: boolean;
}

// ── Lessons and assessments ─────────────────────────────────────────────────

export const LESSON_TYPES = [
  'SABAQ',
  'SABQI',
  'MANZIL',
  'QAIDA_LESSON',
  'NAZRA',
  'TAJWEED',
  'REVISION',
] as const;
export type LessonType = (typeof LESSON_TYPES)[number];

export const ASSESSMENT_RESULTS = [
  'PASSED',
  'REPEAT_PARTIAL',
  'REPEAT_COMPLETE',
  'ADDITIONAL_ASSESSMENT',
] as const;
export type AssessmentResult = (typeof ASSESSMENT_RESULTS)[number];

export const MISTAKE_KINDS = ['RECITATION', 'TAJWEED', 'HESITATION', 'PROMPT'] as const;
export type MistakeKind = (typeof MISTAKE_KINDS)[number];

export interface Surah {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  transliteration: string;
  ayahCount: number;
  revelation: 'MECCAN' | 'MEDINAN';
}

export interface Assignment {
  id: string;
  sessionId: string | null;
  studentId: string;
  teacherId: string;
  lessonId: string | null;
  lessonTitle: string | null;
  /** Position of the lesson in its program, and the program's size. */
  lessonSequence?: number | null;
  curriculumId?: string | null;
  curriculumTitle?: string | null;
  curriculumLessonCount?: number | null;
  lessonType: LessonType;
  juz: number | null;
  surahNumber: number | null;
  surahName: string | null;
  fromAyah: number | null;
  toAyah: number | null;
  page: number | null;
  qaidaLesson?: number | null;
  qaidaPage?: number | null;
  tajweedTopic?: string | null;
  previousRevision: string | null;
  instructions: string | null;
  assignedFor: string;
  status: 'ASSIGNED' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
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

export interface ClassLesson {
  session: {
    id: string;
    startsAt: string;
    endsAt: string;
    status: SessionStatus;
    teacherId: string;
    studentId: string;
  };
  assignment: Assignment | null;
  surah: Surah | null;
  recentAssessments: AssessmentBrief[];
}

export interface LessonInput {
  lessonType: LessonType;
  lessonId?: string | null;
  curriculumId?: string | null;
  qaidaLesson?: number | null;
  qaidaPage?: number | null;
  tajweedTopic?: string | null;
  juz?: number | null;
  surahNumber?: number | null;
  fromAyah?: number | null;
  toAyah?: number | null;
  page?: number | null;
  previousRevision?: string | null;
  instructions?: string | null;
}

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
  status: 'DRAFT' | 'SUBMITTED';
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
  qaidaLesson?: number | null;
  qaidaPage?: number | null;
  exercise?: string | null;
  tajweedTopic?: string | null;
  result: AssessmentResult | null;
  homework: string | null;
  nextLesson: string | null;
  notes: string | null;
  /** Until when the Ustad may correct it; academic supervisors may always correct. */
  correctableUntil?: string | null;
  revision: number;
  submittedAt: string | null;
  mistakes: Mistake[];
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentInput {
  recitationMistakes?: number;
  hesitations?: number;
  tajweedMistakes?: number;
  teacherPrompts?: number;
  fluency?: number | null;
  pronunciation?: number | null;
  memorizationAccuracy?: number | null;
  preparation?: number | null;
  lessonType?: LessonType | null;
  completedSurah?: number | null;
  completedFromAyah?: number | null;
  completedToAyah?: number | null;
  qaidaLesson?: number | null;
  qaidaPage?: number | null;
  exercise?: string | null;
  tajweedTopic?: string | null;
  result?: AssessmentResult | null;
  homework?: string | null;
  nextLesson?: string | null;
  notes?: string | null;
  mistakes?: { surahNumber: number; ayahNumber: number; kind: MistakeKind; note?: string | null }[];
}

// ── Staff observation ───────────────────────────────────────────────────────

export interface ObserverToken {
  url: string;
  token: string;
  room: string;
  identity: string;
  expiresAt: string;
  monitoringLogId: string;
}

export interface MonitoringLog {
  id: string;
  sessionId: string;
  moderatorId: string;
  reason: string;
  notes: string | null;
  startedAt: string;
  endedAt: string | null;
  terminated: boolean;
}

export interface AdminSession {
  id: string;
  bookingId: string;
  kind: SessionKind;
  status: SessionStatus;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  teacher: { id: string; displayName: string; photoUrl: string | null };
  student: { id: string; fullName: string };
  attendance: Attendance;
  monitoringLogs: MonitoringLog[];
}

export interface TicketRef {
  ticketId: string;
  number: string;
}

// ── Participant calls ───────────────────────────────────────────────────────

/** GET /classes/:id (404 for anyone who is not a participant). Deduplicated per request. */
export const getClass = cache((id: string): Promise<ClassSession> =>
  apiRequest<ClassSession>(`/classes/${id}`, { auth }),
);

/** GET /classes/upcoming */
export async function listUpcomingClasses(limit = 20): Promise<ClassSession[]> {
  const page = await apiRequest<{ items: ClassSession[] }>('/classes/upcoming', {
    auth,
    query: { limit },
  });
  return page.items;
}

/** GET /classes?from&to: every class in a range of up to 62 days. */
export async function listClasses(from: Date, to: Date): Promise<ClassSession[]> {
  const page = await apiRequest<{ items: ClassSession[] }>('/classes', {
    auth,
    query: { from: from.toISOString(), to: to.toISOString() },
  });
  return page.items;
}

/** POST /classes/:id/join-token: a 10-minute LiveKit token while the room is open. */
export function createJoinToken(id: string): Promise<JoinToken> {
  return apiRequest<JoinToken>(`/classes/${id}/join-token`, { method: 'POST', auth });
}

/** POST /classes/:id/quality: up to 30 samples per call. */
export function sendQuality(id: string, samples: QualitySample[]): Promise<{ accepted: number }> {
  return apiRequest<{ accepted: number }>(`/classes/${id}/quality`, {
    method: 'POST',
    body: { samples },
    auth,
  });
}

/** GET /classes/:id/reschedules */
export async function listReschedules(id: string): Promise<Reschedule[]> {
  const page = await apiRequest<{ items: Reschedule[] }>(`/classes/${id}/reschedules`, { auth });
  return page.items;
}

/** POST /classes/:id/reschedules: a move, or a replacement for a missed class. */
export function proposeReschedule(
  id: string,
  input: { proposedStartsAt: string; reason?: string },
): Promise<Reschedule> {
  return apiRequest<Reschedule>(`/classes/${id}/reschedules`, {
    method: 'POST',
    body: input,
    auth,
  });
}

export function acceptReschedule(requestId: string): Promise<Reschedule> {
  return apiRequest<Reschedule>(`/reschedule-requests/${requestId}/accept`, {
    method: 'POST',
    auth,
  });
}

export function declineReschedule(requestId: string, reason?: string): Promise<Reschedule> {
  return apiRequest<Reschedule>(`/reschedule-requests/${requestId}/decline`, {
    method: 'POST',
    body: reason ? { reason } : {},
    auth,
  });
}

export function cancelReschedule(requestId: string): Promise<Reschedule> {
  return apiRequest<Reschedule>(`/reschedule-requests/${requestId}/cancel`, {
    method: 'POST',
    auth,
  });
}

/** POST /classes/:id/report: opens a support ticket (child safety is urgent). */
export function reportClass(
  id: string,
  input: { category: string; details: string },
): Promise<TicketRef> {
  return apiRequest<TicketRef>(`/classes/${id}/report`, { method: 'POST', body: input, auth });
}

// ── Lesson and assessment ───────────────────────────────────────────────────

/** GET /classes/:id/lesson: what the classroom reader shows to both participants. */
export const getClassLesson = cache((id: string): Promise<ClassLesson> =>
  apiRequest<ClassLesson>(`/classes/${id}/lesson`, { auth }),
);

/** PUT /classes/:id/lesson: the class's Ustad sets or replaces the lesson. */
export function setClassLesson(id: string, input: LessonInput): Promise<ClassLesson> {
  return apiRequest<ClassLesson>(`/classes/${id}/lesson`, { method: 'PUT', body: input, auth });
}

/** GET /classes/:id/assessment (404 when there is none yet). */
export function getAssessment(id: string): Promise<Assessment> {
  return apiRequest<Assessment>(`/classes/${id}/assessment`, { auth });
}

/** PUT /classes/:id/assessment: create or update the draft. */
export function saveAssessmentDraft(id: string, input: AssessmentInput): Promise<Assessment> {
  return apiRequest<Assessment>(`/classes/${id}/assessment`, {
    method: 'PUT',
    body: input,
    auth,
  });
}

/** POST /classes/:id/assessment: save the given fields and submit. */
export function submitAssessment(id: string, input: AssessmentInput): Promise<Assessment> {
  return apiRequest<Assessment>(`/classes/${id}/assessment`, {
    method: 'POST',
    body: input,
    auth,
  });
}

/** PATCH /classes/:id/assessment: correct a submitted assessment, with a reason. */
export function correctAssessment(
  id: string,
  input: AssessmentInput & { reason: string },
): Promise<Assessment> {
  return apiRequest<Assessment>(`/classes/${id}/assessment`, {
    method: 'PATCH',
    body: input,
    auth,
  });
}

/** GET /quran/surahs: reference data (names and ayah counts only, never Quranic text). */
export const listSurahs = cache((): Promise<Surah[]> =>
  apiRequest<Surah[]>('/quran/surahs', { auth: 'none' }),
);

// ── Staff ───────────────────────────────────────────────────────────────────

export interface LiveBoardItem {
  id: string;
  kind: SessionKind;
  status: SessionStatus;
  bucket: 'live' | 'waiting' | 'upcoming' | 'missed';
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  teacher: { id: string; displayName: string; photoUrl: string | null };
  student: { id: string; fullName: string };
  connected: { ustad: boolean; student: boolean };
  liveSeconds: number | null;
  activeObservers: number;
}

/** GET /admin/classes/live (classes.monitor): today's live, waiting, upcoming and missed classes. */
export async function getLiveBoard(): Promise<{
  generatedAt: string;
  refreshSeconds: number;
  items: LiveBoardItem[];
}> {
  return apiRequest('/admin/classes/live', { auth });
}

/** GET /admin/classes/:id (bookings.manage). */
export function getAdminClass(id: string): Promise<AdminSession> {
  return apiRequest<AdminSession>(`/admin/classes/${id}`, { auth });
}

/** POST /admin/classes/:id/observe: logged and audited before the token is issued. */
export function observeClass(id: string, reason: string): Promise<ObserverToken> {
  return apiRequest<ObserverToken>(`/admin/classes/${id}/observe`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function terminateClass(id: string, reason: string): Promise<void> {
  return apiRequest<void>(`/admin/classes/${id}/terminate`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function saveMonitoringNotes(logId: string, notes: string): Promise<MonitoringLog> {
  return apiRequest<MonitoringLog>(`/admin/monitoring/${logId}/notes`, {
    method: 'POST',
    body: { notes },
    auth,
  });
}

/** Ends the observation; `evaluation` (1–5) rates the class and may be sent again just after. */
export function endObservation(logId: string, evaluation?: number): Promise<MonitoringLog> {
  return apiRequest<MonitoringLog>(`/admin/monitoring/${logId}/end`, {
    method: 'POST',
    ...(evaluation ? { body: { evaluation } } : {}),
    auth,
  });
}

export function escalateObservation(logId: string, summary: string): Promise<TicketRef> {
  return apiRequest<TicketRef>(`/admin/monitoring/${logId}/escalate`, {
    method: 'POST',
    body: { summary },
    auth,
  });
}
