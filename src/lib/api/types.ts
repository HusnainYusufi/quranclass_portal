/**
 * API contract types, written by hand from the agreed contract
 * (backend docs/ARCHITECTURE.md). To be replaced by types generated from the
 * API's OpenAPI document.
 */

import type { CatalogSort, DayPart, Weekday } from '@/lib/teacher-search-shared';

export const SPECIALIZATIONS = ['QAIDA', 'NAZRA', 'TAJWEED', 'HIFZ', 'REVISION'] as const;
export type Specialization = (typeof SPECIALIZATIONS)[number];

export const CREDENTIALS = ['HAFIZ', 'QARI', 'ALIM', 'TAJWEED', 'IJAZAH'] as const;
export type Credential = (typeof CREDENTIALS)[number];

export const QUALIFICATION_TYPES = [...CREDENTIALS, 'DEGREE', 'OTHER'] as const;
export type QualificationType = (typeof QUALIFICATION_TYPES)[number];

export const TEACHER_RANKS = ['CERTIFIED', 'ADVANCED', 'EXPERT'] as const;
export type TeacherRank = (typeof TEACHER_RANKS)[number];

export const GENDERS = ['MALE', 'FEMALE'] as const;
export type Gender = (typeof GENDERS)[number];

export const GENDER_PREFERENCES = ['ANY', 'FEMALE', 'MALE'] as const;
export type GenderPreference = (typeof GENDER_PREFERENCES)[number];

export const AGE_GROUPS = ['CHILDREN', 'TEENS', 'ADULTS'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const LEARNER_LEVELS = ['BEGINNER', 'ELEMENTARY', 'INTERMEDIATE', 'ADVANCED'] as const;
export type LearnerLevel = (typeof LEARNER_LEVELS)[number];

export const UI_LANGUAGES = ['en', 'ur'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

export const ACCOUNT_TYPES = ['STUDENT', 'PARENT', 'USTAD_APPLICANT'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** RFC 9457 problem details. `code` is stable and translated by the portal. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
  errors?: unknown;
  /** Machine-readable extras, for example `missing` on application-incomplete. */
  details?: Record<string, unknown>;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/** Money in minor units: PKR 500 = 50000. */
export interface TeacherRates {
  currency: 'PKR';
  hourlyMinor: number | null;
  monthlyMinor: number | null;
}

/** Item of GET /teachers. */
export interface TeacherCard {
  id: string;
  displayName: string;
  gender: Gender;
  photoUrl: string | null;
  headline: string | null;
  yearsExperience: number;
  /** ISO 639 codes. */
  languages: string[];
  specializations: Specialization[];
  credentials: Credential[];
  rank: TeacherRank;
  rating: { average: number | null; count: number };
  completedClasses: number;
  activeStudents: number;
  rates: TeacherRates;
  offersTrial: boolean;
  acceptingBookings: boolean;
  /** IANA time zone the Ustad teaches in. */
  timezone: string;
}

export interface Qualification {
  type: QualificationType;
  title: string;
  institution: string | null;
  year: number | null;
}

/** GET /teachers/:id */
export interface TeacherProfile extends TeacherCard {
  bio: string | null;
  ageGroups: AgeGroup[];
  qualifications: Qualification[];
  introVideoUrl: string | null;
}

export interface TeacherFilters {
  q?: string;
  specialization?: Specialization;
  language?: string;
  gender?: Gender;
  rank?: TeacherRank;
  minExperience?: number;
  /** 1 to 5; ignored by the API while reviews are switched off. */
  minRating?: number;
  minHourlyFeeMinor?: number;
  maxHourlyFeeMinor?: number;
  maxMonthlyFeeMinor?: number;
  /** Free on any of these days... */
  days?: Weekday[];
  /** ...during any of these parts of the day, in `tz`. */
  times?: DayPart[];
  /** IANA time zone of the searcher. */
  tz?: string;
  sort?: CatalogSort;
  trial?: boolean;
  cursor?: string;
  limit?: number;
}

/** GET /me. Roles and permissions are database-backed, not from the token. */
export interface Me {
  id: string;
  email: string | null;
  fullName: string;
  phone: string | null;
  phoneVerified: boolean;
  timezone: string;
  preferredLanguage: UiLanguage;
  roles: string[];
  permissions: string[];
  onboarded: boolean;
  accountType: AccountType | null;
  /** The caller's own learner profile; null for parents without one. */
  studentProfileId: string | null;
  gender: Gender | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  country: string | null;
  city: string | null;
  /** A short-lived link to the profile photo. */
  avatarUrl: string | null;
  /** For a minor who signed up themself: whether their guardian confirmed. */
  guardianConsent: GuardianConsentStatus | null;
}

export type GuardianConsentStatus = 'NOT_REQUIRED' | 'PENDING' | 'GRANTED' | 'DECLINED';

export interface GuardianDetails {
  fullName: string;
  email: string;
  phone: string;
  relation: string;
}

/** POST /me/onboarding */
export interface OnboardingRequest {
  accountType: AccountType;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  /** ISO 3166-1 alpha-2 */
  country: string;
  city?: string;
  gender?: Gender;
  preferredLanguage: UiLanguage;
  timezone: string;
  acceptTerms: true;
  acceptPrivacy: true;
  acceptMonitoring: true;
  learner?: {
    learningObjective: Specialization;
    currentLevel: LearnerLevel;
    genderPreference?: GenderPreference;
  };
  guardian?: GuardianDetails;
}

/** POST /me/phone/verification */
export interface PhoneCodeSent {
  expiresAt: string;
  resendAfter: string;
}

export interface Child {
  /** The child's user id. */
  id: string;
  /** The child's learner profile id: use this for bookings, progress and certificates. */
  studentId: string;
  fullName: string;
  /** YYYY-MM-DD. Null until known, e.g. for a minor who signed up on their own. */
  dateOfBirth: string | null;
  gender: Gender | null;
  learningObjective: Specialization;
  currentLevel: LearnerLevel;
  relation: string;
  /** A minor with their own login who named this parent as guardian. */
  hasLogin: boolean;
  /** Archived profiles cannot be booked or join classes until restored. */
  archived: boolean;
  guardianConsentStatus: GuardianConsentStatus;
  /** This parent is the primary guardian. */
  isPrimary: boolean;
}

/** POST /me/children */
export interface NewChildRequest {
  fullName: string;
  dateOfBirth: string;
  gender: Gender;
  learningObjective: Specialization;
  currentLevel: LearnerLevel;
  acceptMonitoring: true;
}

// ── Ustad application (PRD §6) ─────────────────────────────────────────────

export const APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'DOCUMENTS_REQUIRED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'APPROVED',
  'REJECTED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const DOCUMENT_TYPES = [
  'PHOTO',
  'CNIC_FRONT',
  'CNIC_BACK',
  'CERTIFICATE',
  'INTRO_VIDEO',
  'OTHER',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Documents the API requires before submission. */
export const REQUIRED_DOCUMENT_TYPES = ['PHOTO', 'CNIC_FRONT', 'CNIC_BACK'] as const;

export type DocumentStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type FileStatus = 'PENDING_UPLOAD' | 'PENDING_SCAN' | 'CLEAN' | 'INFECTED' | 'DELETED';

export const PAYOUT_METHODS = ['BANK_TRANSFER', 'JAZZCASH', 'EASYPAISA'] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

export const INTERVIEW_MODES = ['IN_PLATFORM', 'EXTERNAL_LINK', 'IN_PERSON'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export const VERIFICATION_TYPES = [
  'IDENTITY',
  'DOCUMENTS',
  'QUALIFICATIONS',
  'REFERENCES',
  'SAFEGUARDING',
] as const;
export type VerificationType = (typeof VERIFICATION_TYPES)[number];
export const VERIFICATION_RESULTS = ['PENDING', 'PASSED', 'FAILED'] as const;
export type VerificationResult = (typeof VERIFICATION_RESULTS)[number];

export const RECOMMENDATIONS = ['APPROVE', 'REASSESS', 'REJECT'] as const;
export type Recommendation = (typeof RECOMMENDATIONS)[number];

/** Including NOT_QUALIFIED, which only staff see. */
export type InternalRank = 'NOT_QUALIFIED' | TeacherRank;

export const TEACHER_STATUSES = [
  'PENDING_AGREEMENT',
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED',
] as const;
export type TeacherStatus = 'APPLICANT' | (typeof TEACHER_STATUSES)[number];

/** Upload content types the API accepts (backend upload policy). */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const DOCUMENT_CONTENT_TYPES = [...IMAGE_TYPES, 'application/pdf'] as const;
export const VIDEO_TYPES = ['video/mp4', 'video/webm'] as const;
export type UploadContentType =
  (typeof DOCUMENT_CONTENT_TYPES)[number] | (typeof VIDEO_TYPES)[number];

export interface TeacherReference {
  name: string;
  relation: string;
  phone: string;
  email?: string;
}

export interface ApplicationDocument {
  id: string;
  type: DocumentType;
  status: DocumentStatus;
  reviewNote: string | null;
  file: {
    id: string;
    status: FileStatus;
    contentType: string;
    originalName: string | null;
    sizeBytes: number;
  };
  createdAt: string;
}

export interface ApplicationQualification {
  id: string;
  type: QualificationType;
  title: string;
  institution: string | null;
  year: number | null;
  documentId: string | null;
  verified: boolean;
}

export interface InterviewSlot {
  id: string;
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  meetingUrl: string | null;
  /** The address of an in-person interview. */
  location: string | null;
  status: InterviewStatus;
}

/** GET /teacher-applications/me: what the applicant sees. */
export interface Application {
  id: string;
  teacherId: string;
  status: ApplicationStatus;
  displayName: string;
  gender: Gender;
  dateOfBirth: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
  cnicLast4: string | null;
  institute: string | null;
  yearsExperience: number;
  experienceSummary: string | null;
  specializations: Specialization[];
  languages: string[];
  ageGroups: AgeGroup[];
  timezone: string;
  availabilityNote: string | null;
  expectedHourlyFeeMinor: number | null;
  expectedMonthlyFeeMinor: number | null;
  currency: string;
  headline: string | null;
  bio: string | null;
  references: TeacherReference[];
  documents: ApplicationDocument[];
  qualifications: ApplicationQualification[];
  payoutAccount: {
    method: PayoutMethod;
    accountTitle: string;
    accountLast4: string;
    bankName: string | null;
  } | null;
  interview: InterviewSlot | null;
  documentsRequestNote: string | null;
  decisionReason: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** PATCH /teacher-applications/:id. Every field optional; null clears. */
export interface ApplicationUpdate {
  displayName?: string;
  gender?: Gender;
  dateOfBirth?: string;
  city?: string;
  country?: string;
  cnic?: string;
  institute?: string | null;
  yearsExperience?: number;
  experienceSummary?: string | null;
  specializations?: Specialization[];
  languages?: string[];
  ageGroups?: AgeGroup[];
  timezone?: string;
  availabilityNote?: string | null;
  expectedHourlyFeeMinor?: number | null;
  expectedMonthlyFeeMinor?: number | null;
  headline?: string | null;
  bio?: string | null;
  references?: TeacherReference[];
}

export interface NewQualification {
  type: QualificationType;
  title: string;
  institution?: string;
  year?: number;
  documentId?: string;
}

export interface PayoutAccountInput {
  method: PayoutMethod;
  accountTitle: string;
  accountNumber: string;
  bankName?: string;
}

/** POST /files/uploads */
export interface UploadTicket {
  fileId: string;
  method: 'PUT';
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
}

export interface UploadedFile {
  id: string;
  purpose: string;
  status: FileStatus;
  contentType: string;
  sizeBytes: number;
  originalName: string | null;
  createdAt: string;
}

/** GET /me/teacher-profile */
export interface OwnTeacherProfile {
  id: string;
  status: TeacherStatus;
  displayName: string;
  gender: Gender;
  rank: InternalRank | null;
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  currency: string;
  offersTrial: boolean;
  acceptingBookings: boolean;
  statusReason: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  agreementAcceptedAt: string | null;
  agreementVersion: string;
}

export interface OwnTeacherProfileUpdate {
  acceptingBookings?: boolean;
  headline?: string | null;
  bio?: string | null;
}

// ── Admin: applications, interviews, Ustads (PRD §6, §18) ───────────────────

export interface ApplicationSummary {
  id: string;
  teacherId: string;
  status: ApplicationStatus;
  displayName: string;
  gender: Gender;
  specializations: Specialization[];
  submittedAt: string | null;
  reviewerId: string | null;
  createdAt: string;
}

export interface InterviewAssessment {
  recitation: number;
  tajweed: number;
  teaching: number;
  communication: number;
  experience: number;
  professionalism: number;
  technical: number;
  /** Weighted score, for example 77.25. */
  score: number;
  rank: InternalRank;
  safeguardingPassed: boolean;
  criticalFailure: boolean;
  criticalFailureNote: string | null;
  recommendation: Recommendation;
  notes: string | null;
  assessedById: string;
  createdAt: string;
}

export interface Interview extends InterviewSlot {
  applicationId: string;
  interviewerId: string;
  cancelReason: string | null;
  assessment: InterviewAssessment | null;
}

export interface VerificationCheck {
  type: VerificationType;
  result: VerificationResult;
  notes: string | null;
  checkedById: string | null;
  checkedAt: string | null;
}

export interface AdminApplication extends Application {
  userId: string;
  reviewerId: string | null;
  reviewStartedAt: string | null;
  decidedAt: string | null;
  contact: { fullName: string; email: string | null; phone: string | null };
  duplicateCnic: boolean;
  verificationChecks: VerificationCheck[];
  interviews: Interview[];
}

export interface ScheduleInterviewInput {
  applicationId: string;
  interviewerId: string;
  /** ISO 8601 with offset. */
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  meetingUrl?: string;
  /** Required for IN_PERSON. */
  location?: string;
}

export const CRITERIA = [
  'recitation',
  'tajweed',
  'teaching',
  'communication',
  'experience',
  'professionalism',
  'technical',
] as const;
export type Criterion = (typeof CRITERIA)[number];

export interface AssessmentInput extends Record<Criterion, number> {
  safeguardingPassed: boolean;
  criticalFailure: boolean;
  criticalFailureNote?: string;
  recommendation: Recommendation;
  notes?: string;
}

export interface ApproveTeacherInput {
  rank?: TeacherRank;
  rankOverrideReason?: string;
  hourlyRateMinor?: number | null;
  monthlyRateMinor?: number | null;
  offersTrial: boolean;
}

export interface AdminTeacher {
  id: string;
  userId: string;
  status: TeacherStatus;
  displayName: string;
  gender: Gender;
  rank: InternalRank | null;
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  currency: string;
  offersTrial: boolean;
  acceptingBookings: boolean;
  statusReason: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
}

// ── Admin: settings and feature flags (PRD §40) ─────────────────────────────

export interface SystemSetting {
  key: string;
  value: unknown;
  defaultValue: unknown;
  isDefault: boolean;
  description: string;
}

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  isDefault: boolean;
  description: string;
}

export interface InterviewScoring {
  weights: Record<Criterion, number>;
  thresholds: { certified: number; advanced: number; expert: number };
}

/** PRD §6 proposed defaults, used when the viewer cannot read settings. */
export const DEFAULT_INTERVIEW_SCORING: InterviewScoring = {
  weights: {
    recitation: 25,
    tajweed: 25,
    teaching: 20,
    communication: 10,
    experience: 10,
    professionalism: 5,
    technical: 5,
  },
  thresholds: { certified: 60, advanced: 75, expert: 90 },
};
