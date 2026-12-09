/**
 * Client-safe types and constants for the Ustad lifecycle: staff detail,
 * rank history, quality inputs, rate proposals, change requests and the
 * interview room (backend teachers/lifecycle.contracts.ts,
 * reporting/teacher-quality.contracts.ts).
 */
import type {
  AdminTeacher,
  AgeGroup,
  Gender,
  InternalRank,
  InterviewMode,
  InterviewStatus,
  QualificationType,
  Specialization,
  TeacherRank,
  TeacherStatus,
} from './types';

export const PROPOSAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const CHANGE_KINDS = [
  'PROFILE_DETAILS',
  'QUALIFICATION',
  'PHOTO',
  'INTRO_VIDEO',
  'IDENTITY_DOCUMENTS',
] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export const IDENTITY_DOCUMENT_TYPES = ['CNIC_FRONT', 'CNIC_BACK', 'OTHER'] as const;
export type IdentityDocumentType = (typeof IDENTITY_DOCUMENT_TYPES)[number];

export const RANK_SOURCES = ['INTERVIEW', 'QUALITY_REVIEW', 'ADMIN_OVERRIDE'] as const;
export type RankSource = (typeof RANK_SOURCES)[number];

/** Sources staff may pick when re-ranking; INTERVIEW comes only from an assessment. */
export const RERANK_SOURCES = ['QUALITY_REVIEW', 'ADMIN_OVERRIDE'] as const;
export type RerankSource = (typeof RERANK_SOURCES)[number];

export type FileStatus = 'PENDING_UPLOAD' | 'PENDING_SCAN' | 'CLEAN' | 'INFECTED' | 'DELETED';

// ── Staff: one Ustad ────────────────────────────────────────────────────────

export interface RankRecord {
  id: string;
  rank: InternalRank;
  /** Score × 100, for example 7725 for 77.25. */
  scoreHundredths: number | null;
  source: RankSource;
  reason: string | null;
  assignedById: string;
  assignedByName: string | null;
  createdAt: string;
}

export interface AdminTeacherDetail extends AdminTeacher {
  headline: string | null;
  bio: string | null;
  yearsExperience: number;
  languages: string[];
  specializations: Specialization[];
  ageGroups: AgeGroup[];
  credentials: QualificationType[];
  timezone: string;
  agreementAcceptedAt: string | null;
  ratingAverage: number | null;
  ratingCount: number;
  completedClasses: number;
  activeStudents: number;
  rankHistory: RankRecord[];
  pendingRateProposals: number;
  pendingChangeRequests: number;
}

export interface RerankInput {
  rank: TeacherRank;
  reason: string;
  source: RerankSource;
  score?: number;
}

interface Outcomes {
  completed: number;
  ustadNoShows: number;
  studentNoShows: number;
  bothAbsent: number;
  interrupted: number;
  underReview: number;
  /** Basis points: 9500 = 95%. Null with no finished classes. */
  attendanceRateBp: number | null;
}

/** GET /admin/teachers/:id/quality: what a quality review looks at. */
export interface TeacherQuality {
  teacherId: string;
  generatedAt: string;
  windowDays: number;
  classes: { lifetime: Outcomes; recent: Outcomes };
  punctuality: { lateJoins: number; averageLateSeconds: number | null };
  reviews: {
    average: number | null;
    count: number;
    recentAverage: number | null;
    recentCount: number;
    hidden: number;
  };
  assessments: { submitted: number; overdue: number };
  connection: { samples: number; poorShareBp: number | null };
  complaints: { teacherComplaints: number; childSafety: number; open: number; verified?: number };
  interview: { scoreHundredths: number; rank: InternalRank; assessedAt: string } | null;
  /** Stored 90-day quality score; null before the first daily run. */
  score?: TeacherQualityScore | null;
}

/** The stored Ustad quality score (0–100) and what it was built from. */
export interface TeacherQualityScore {
  value: number | null;
  /** Each input on 0–100; null when there was nothing to measure. */
  inputs: Record<string, number | null>;
  weights: Record<string, number>;
  /** Points taken off for verified complaints and safeguarding findings. */
  penalty: number;
  windowDays: number;
  sampleSize: number;
  computedAt: string;
}

// ── Rate proposals ──────────────────────────────────────────────────────────

export interface AdminRateProposal {
  id: string;
  teacherId: string;
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  currency: string;
  note: string | null;
  status: ProposalStatus;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  decidedById: string | null;
  teacher: {
    displayName: string;
    status: TeacherStatus;
    hourlyRateMinor: number | null;
    monthlyRateMinor: number | null;
    currency: string;
  };
}

// ── Change requests ─────────────────────────────────────────────────────────

export interface ChangePayload {
  details?: {
    displayName?: string;
    languages?: string[];
    specializations?: Specialization[];
    ageGroups?: AgeGroup[];
    yearsExperience?: number;
  };
  qualification?: {
    type: QualificationType;
    title: string;
    institution?: string;
    year?: number;
  };
  documents?: { type: IdentityDocumentType; fileId: string }[];
}

export interface ChangeFile {
  id: string;
  status: FileStatus;
  contentType: string;
  originalName: string | null;
  sizeBytes: number;
}

export interface ChangeRequest {
  id: string;
  teacherId: string;
  kind: ChangeKind;
  payload: ChangePayload;
  files: ChangeFile[];
  note: string | null;
  status: ProposalStatus;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface AdminChangeRequest extends ChangeRequest {
  decidedById: string | null;
  teacher: {
    displayName: string;
    status: TeacherStatus;
    gender: Gender;
    languages: string[];
    specializations: Specialization[];
    ageGroups: AgeGroup[];
    yearsExperience: number;
    hasPhoto: boolean;
    hasIntroVideo: boolean;
  };
}

export type CreateChangeRequestInput =
  | { kind: 'PROFILE_DETAILS'; details: NonNullable<ChangePayload['details']>; note?: string }
  | {
      kind: 'QUALIFICATION';
      qualification: NonNullable<ChangePayload['qualification']>;
      fileId?: string;
      note?: string;
    }
  | { kind: 'PHOTO' | 'INTRO_VIDEO'; fileId: string; note?: string }
  | {
      kind: 'IDENTITY_DOCUMENTS';
      documents: { type: IdentityDocumentType; fileId: string }[];
      note?: string;
    };

// ── Interviews ──────────────────────────────────────────────────────────────

export type InterviewRole = 'APPLICANT' | 'INTERVIEWER' | 'STAFF';

/** GET /interviews/:id: what the room page shows before joining. */
export interface InterviewRoom {
  id: string;
  applicationId: string;
  applicantName: string;
  interviewerName: string | null;
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  meetingUrl: string | null;
  location: string | null;
  status: InterviewStatus;
  role: InterviewRole;
  /** 15 minutes before the start. */
  opensAt: string;
  /** 30 minutes after the planned end. */
  closesAt: string;
}

export interface InterviewJoinToken {
  url: string;
  token: string;
  room: string;
  identity: string;
  role: InterviewRole;
  expiresAt: string;
}

/** One row of GET /admin/interviews. */
export interface AdminInterview {
  id: string;
  applicationId: string;
  teacherId: string;
  applicantName: string;
  applicationStatus: string;
  interviewerId: string;
  interviewerName: string | null;
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  meetingUrl: string | null;
  location: string | null;
  status: InterviewStatus;
  cancelReason: string | null;
}

export interface StaffOption {
  id: string;
  fullName: string;
  email: string | null;
}

// ── Ustad workspace: learners (GET /me/students) ────────────────────────────

export interface TaughtLearner {
  /** Student profile ID, as used by /students/:id/progress. */
  studentId: string;
  fullName: string;
  managed: boolean;
  learningObjective: Specialization | null;
  currentLevel: string | null;
  /** ACTIVE while a booking with this Ustad is confirmed or past due. */
  status: 'ACTIVE' | 'PAST';
  activeBookings: number;
  pastBookings: number;
  since: string;
  nextClass: { sessionId: string; bookingId: string; startsAt: string; endsAt: string } | null;
  lastAssessmentAt: string | null;
}

/** Keys of the change kinds that may carry files, and what kind of file. */
export const CHANGE_FILE_KIND: Record<ChangeKind, 'image' | 'video' | 'document' | null> = {
  PROFILE_DETAILS: null,
  QUALIFICATION: 'document',
  PHOTO: 'image',
  INTRO_VIDEO: 'video',
  IDENTITY_DOCUMENTS: 'document',
};
