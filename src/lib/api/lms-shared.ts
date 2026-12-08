/**
 * Client-safe constants and response types for lessons, revision, placement,
 * Hifz exams, the Quran reader and announcements. Values repeat the API's
 * (`src/modules/learning/learning.contracts.ts`, `announcements.contracts.ts`).
 * Server calls live in `lms.ts` and `announcements.ts`.
 */
import type { AssessmentBrief, Assignment, LessonType, MistakeKind } from './classes';
import type { CertificateKind } from './progress';
import type { LearnerLevel, Specialization } from './types';

/** Tajweed syllabus topics (keys; labels come from messages). */
export const TAJWEED_TOPICS = [
  'makharij',
  'sifaat',
  'heavy-light-letters',
  'noon-sakinah-tanween',
  'meem-sakinah',
  'ghunnah',
  'qalqalah',
  'madd',
  'ra-rules',
  'lam-rules',
  'hamzat-al-wasl',
  'waqf-ibtida',
] as const;
export type TajweedTopic = (typeof TAJWEED_TOPICS)[number];

export const QAIDA_MAX_LESSON = 60;
export const QAIDA_MAX_PAGE = 300;

/** Lesson types whose passed result needs the completed ayah range. */
export const RANGE_LESSON_TYPES: readonly LessonType[] = ['SABAQ', 'SABQI', 'MANZIL'];

export function needsRange(lessonType: LessonType | '' | null): boolean {
  return lessonType !== '' && lessonType !== null && RANGE_LESSON_TYPES.includes(lessonType);
}

export const SPECIALIZATIONS: readonly Specialization[] = [
  'QAIDA',
  'NAZRA',
  'TAJWEED',
  'HIFZ',
  'REVISION',
];
export const LEARNER_LEVELS: readonly LearnerLevel[] = [
  'BEGINNER',
  'ELEMENTARY',
  'INTERMEDIATE',
  'ADVANCED',
];

export const REVISION_SCOPES = ['JUZ', 'SURAH'] as const;
export type RevisionScope = (typeof REVISION_SCOPES)[number];
export const REVISION_CYCLES = ['SABQI', 'MANZIL', 'DOHRAI'] as const;
export type RevisionCycle = (typeof REVISION_CYCLES)[number];
export type DueState = 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING';

export const HIFZ_EXAM_KINDS = ['JUZ', 'COMPLETE'] as const;
export type HifzExamKind = (typeof HIFZ_EXAM_KINDS)[number];
export const HIFZ_EXAM_STATUSES = ['SCHEDULED', 'PASSED', 'FAILED', 'CANCELLED'] as const;
export type HifzExamStatus = (typeof HIFZ_EXAM_STATUSES)[number];

export const CERTIFICATE_KINDS: readonly CertificateKind[] = [
  'QAIDA_COMPLETION',
  'NAZRA_COMPLETION',
  'TAJWEED_COMPLETION',
  'HIFZ_JUZ',
  'HIFZ_COMPLETE',
  'COURSE_COMPLETION',
];

/** The Hifz exam kind a certificate kind needs, if any. */
export function examKindFor(kind: CertificateKind): HifzExamKind | null {
  if (kind === 'HIFZ_JUZ') return 'JUZ';
  return kind === 'HIFZ_COMPLETE' ? 'COMPLETE' : null;
}

export const ANNOUNCEMENT_AUDIENCES = ['EVERYONE', 'LEARNERS', 'PARENTS', 'USTADS'] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];
export const ANNOUNCEMENT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

// ── Progress insights ───────────────────────────────────────────────────────

export interface AttendanceStats {
  attended: number;
  completed: number;
  studentNoShows: number;
  bothAbsent: number;
  ustadNoShows: number;
  /** Basis points (10000 = 100%); null before the first finalized class. */
  attendanceRateBp: number | null;
  currentStreak: number;
  longestStreak: number;
}

export interface SkillView {
  track: 'QAIDA' | 'TAJWEED';
  /** Qaida lesson number, or Tajweed topic key. */
  unit: string;
  status: 'PRACTISING' | 'MASTERED';
  attempts: number;
  lastPractisedAt: string;
  masteredAt: string | null;
}

export interface TrendPoint {
  weekStart: string;
  assessments: number;
  recitationMistakes: number | null;
  tajweedMistakes: number | null;
  hesitations: number | null;
  teacherPrompts: number | null;
  uniqueMistakes: number;
}

export interface MistakeHotspot {
  surahNumber: number;
  ayahNumber: number;
  count: number;
  kinds: MistakeKind[];
  lastAt: string;
}

export type MilestoneKind =
  | 'CLASSES_ATTENDED'
  | 'SURAH_MEMORIZED'
  | 'JUZ_MEMORIZED'
  | 'QAIDA_LESSON_MASTERED'
  | 'TAJWEED_TOPIC_MASTERED'
  | 'CERTIFICATE_ISSUED';

export interface Milestone {
  kind: MilestoneKind;
  value: number | null;
  label: string | null;
  at: string;
}

/** The fields `GET /students/:id/progress` adds for attendance, skills and trends. */
export interface ProgressInsights {
  attendance: AttendanceStats;
  skills: SkillView[];
  mistakeTrend: TrendPoint[];
  mistakeHotspots: MistakeHotspot[];
  milestones: Milestone[];
}

export interface MistakeHistoryItem {
  id: string;
  sessionId: string;
  surahNumber: number;
  ayahNumber: number;
  kind: MistakeKind;
  note: string | null;
  recordedAt: string;
}

export interface StudentOverview {
  studentId: string;
  student: { name: string; learningObjective: Specialization; currentLevel: LearnerLevel } | null;
  todayLesson: Assignment | null;
  nextLesson: Assignment | null;
  nextClass: { id: string; startsAt: string; endsAt: string; status: string } | null;
  attendance: AttendanceStats;
  revision: { overdue: number; dueToday: number };
  latestMilestone: Milestone | null;
  lastAssessment: AssessmentBrief | null;
  openHomework: number;
}

// ── Lessons and curricula ───────────────────────────────────────────────────

export interface CurriculumLesson {
  id: string;
  sequence: number;
  title: string;
  titleUr: string | null;
  lessonType: LessonType;
  surahNumber: number | null;
  fromAyah: number | null;
  toAyah: number | null;
  qaidaLesson: number | null;
  qaidaPage: number | null;
  tajweedTopic: string | null;
  objectives: string | null;
  exercise: string | null;
  completionCriteria: string | null;
}

/** A published program (`GET /curricula`). */
export interface CurriculumOption {
  id: string;
  title: string;
  titleUr: string | null;
  specialization: Specialization;
  level: LearnerLevel;
  lessonCount: number;
}

export interface CurriculumWithLessons extends CurriculumOption {
  lessons: CurriculumLesson[];
}

export interface CurriculumProgressItem {
  curriculumId: string;
  title: string;
  titleUr: string | null;
  specialization: Specialization;
  level: LearnerLevel;
  lessonCount: number;
  passedLessons: number;
  nextLesson: CurriculumLesson | null;
  lastActivityAt: string | null;
}

export interface AssessmentRevision {
  revision: number;
  reason: string;
  editedById: string;
  editedByName: string | null;
  previous: Record<string, unknown>;
  createdAt: string;
}

// ── Revision, placement, Hifz exams ─────────────────────────────────────────

export interface RevisionTrack {
  id: string;
  studentId: string;
  scope: RevisionScope;
  reference: number;
  label: string;
  cycle: RevisionCycle;
  intervalDays: number;
  lastRevisedAt: string | null;
  nextDueOn: string;
  dueState: DueState;
  daysOverdue: number;
  active: boolean;
}

export interface RevisionView {
  studentId: string;
  today: string;
  tracks: RevisionTrack[];
  lastRevisedSurahs: { surah: number; label: string; at: string }[];
  lastRevisedJuz: { juz: number; at: string }[];
}

export interface RevisionDue {
  today: string;
  items: (RevisionTrack & { studentName: string })[];
}

export interface Placement {
  id: string;
  studentId: string;
  sessionId: string | null;
  assessedById: string;
  assessedByName: string | null;
  teacherId: string | null;
  specialization: Specialization;
  level: LearnerLevel;
  startingPoint: string | null;
  qaidaLesson: number | null;
  surahNumber: number | null;
  fromAyah: number | null;
  recommendedCurriculumId: string | null;
  recommendedCurriculumTitle: string | null;
  notes: string | null;
  createdAt: string;
}

export interface JuzResult {
  juz: number;
  score: number;
  mistakes: number;
  passed: boolean;
  note?: string | null;
}

export interface HifzExam {
  id: string;
  studentId: string;
  studentName: string | null;
  kind: HifzExamKind;
  juz: number[];
  scheduledFor: string;
  examinerId: string;
  examinerName: string | null;
  status: HifzExamStatus;
  results: JuzResult[];
  coverage: { juz: number; percent: number }[];
  notes: string | null;
  decidedAt: string | null;
  decidedByName: string | null;
  certificateIds: string[];
  createdAt: string;
}

// ── Quran reader (licensed text only) ───────────────────────────────────────

export interface MushafEdition {
  id: string;
  key: string;
  name: string;
  nameUr: string | null;
  script: 'UTHMANI' | 'INDO_PAK';
  linesPerPage: number | null;
  pageCount: number;
  sourceName: string;
  licence: string;
  status: 'IMPORTED' | 'VERIFIED' | 'WITHDRAWN';
  verifiedAt: string | null;
  ayahCount: number;
}

export interface MushafPage {
  edition: string;
  page: number;
  pageCount: number;
  ayahs: { surah: number; ayah: number; text: string; juz: number; hizb: number | null }[];
}

export interface Bookmark {
  id: string;
  studentId: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  label: string | null;
  createdAt: string;
}

// ── Announcements ───────────────────────────────────────────────────────────

export interface MyAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  pinned: boolean;
  publishedAt: string | null;
  endsAt: string | null;
}

export interface Announcement {
  id: string;
  title: string;
  titleUr: string | null;
  body: string;
  bodyUr: string | null;
  audience: AnnouncementAudience;
  locale: 'en' | 'ur' | null;
  status: AnnouncementStatus;
  pinned: boolean;
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
