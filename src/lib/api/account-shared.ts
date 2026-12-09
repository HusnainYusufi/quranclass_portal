/** Account, guardian and consent shapes shared by server and client code (no server imports). */
import type { GuardianConsentStatus } from './types';

export const GUARDIAN_RELATIONS = [
  'FATHER',
  'MOTHER',
  'GRANDPARENT',
  'SIBLING',
  'GUARDIAN',
  'OTHER',
] as const;
export type GuardianRelation = (typeof GUARDIAN_RELATIONS)[number];

export type GuardianRequestState = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'SUPERSEDED' | 'EXPIRED';

/** GET /me/guardian: a minor's guardian and the latest confirmation link. */
export interface GuardianConsentView {
  status: GuardianConsentStatus;
  guardian: {
    fullName: string;
    relation: GuardianRelation;
    emailHint: string | null;
    phoneHint: string | null;
    confirmed: boolean;
  } | null;
  request: {
    id: string;
    state: GuardianRequestState;
    expiresAt: string;
    lastSentAt: string | null;
    sentCount: number;
    resendAvailableAt: string | null;
    canResend: boolean;
  } | null;
}

export interface GuardianContact {
  fullName: string;
  email: string;
  phone: string;
  relation: GuardianRelation;
}

/** GET /me/guardian-requests: requests addressed to the signed-in person's email. */
export interface GuardianRequest {
  id: string;
  learnerName: string;
  relation: GuardianRelation;
  requestedAt: string;
  expiresAt: string;
}

/** GET /guardian-consents/:token (public). */
export interface GuardianLinkView {
  state: GuardianRequestState;
  learnerFirstName: string;
  guardianName: string;
  relation: GuardianRelation;
  expiresAt: string;
}

export interface GuardianDecision {
  state: 'CONFIRMED' | 'DECLINED';
  studentId: string;
}

export const ACCEPTABLE_CONSENTS = ['TERMS', 'PRIVACY', 'CLASS_MONITORING'] as const;
export type AcceptableConsent = (typeof ACCEPTABLE_CONSENTS)[number];
export type ConsentType =
  AcceptableConsent | 'GUARDIAN' | 'TEACHER_AGREEMENT' | 'CODE_OF_CONDUCT' | (string & {});

export interface ConsentItem {
  id: string;
  type: ConsentType;
  version: string;
  subjectUserId: string;
  subjectName: string;
  aboutMe: boolean;
  grantedByMe: boolean;
  createdAt: string;
  revokedAt: string | null;
  current: boolean;
  withdrawable: boolean;
}

export interface ConsentOverview {
  items: ConsentItem[];
  required: { type: AcceptableConsent; version: string }[];
}

export type ClosureBlockerCode = 'staff' | 'ustad' | 'open-bookings';

export interface ClosureCheck {
  allowed: boolean;
  blockers: { code: ClosureBlockerCode; count: number | null }[];
  childrenToDeactivate: { userId: string; fullName: string }[];
}

export interface ProfileUpdate {
  fullName?: string;
  city?: string | null;
  country?: string;
  gender?: 'MALE' | 'FEMALE' | null;
  preferredLanguage?: 'en' | 'ur';
  timezone?: string;
}

export interface ChildUpdate {
  fullName?: string;
  dateOfBirth?: string;
  gender?: 'MALE' | 'FEMALE';
  relation?: GuardianRelation;
}

/** Account states, for staff views. */
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

/** GET /admin/users/:id/family */
export interface FamilyView {
  children: {
    userId: string;
    studentId: string;
    fullName: string;
    relation: string;
    isPrimary: boolean;
    hasLogin: boolean;
    status: AccountStatus;
    archived: boolean;
    guardianConsent: GuardianConsentStatus;
  }[];
  guardians: {
    userId: string | null;
    fullName: string;
    email: string | null;
    phone: string | null;
    relation: string;
    isPrimary: boolean;
  }[];
  consentRequests: {
    id: string;
    state: GuardianRequestState;
    createdAt: string;
    expiresAt: string;
    sentCount: number;
    decidedAt: string | null;
  }[];
}

/** GET /admin/users/:id */
export interface AdminUserDetail {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  phoneVerified: boolean;
  accountType: 'STUDENT' | 'PARENT' | 'USTAD_APPLICANT' | 'CHILD' | 'STAFF' | null;
  status: AccountStatus;
  roles: string[];
  onboarded: boolean;
  createdAt: string;
  roleDetails: { key: string; name: string; kind: 'CUSTOMER' | 'STAFF' }[];
  hasLogin: boolean;
  gender: 'MALE' | 'FEMALE' | null;
  dateOfBirth: string | null;
  country: string | null;
  city: string | null;
  timezone: string;
  preferredLanguage: 'en' | 'ur';
  onboardedAt: string | null;
  studentProfileId: string | null;
  guardedStudentIds: string[];
  teacherProfileId: string | null;
  statusReason: string | null;
  statusChangedAt: string | null;
  guardianConsent: GuardianConsentStatus | null;
}

export interface AdminUserUpdate {
  fullName?: string;
  dateOfBirth?: string;
  gender?: 'MALE' | 'FEMALE' | null;
  city?: string | null;
  country?: string;
  preferredLanguage?: 'en' | 'ur';
  timezone?: string;
}

export type AdminAccountAction = 'suspend' | 'reactivate' | 'deactivate';
