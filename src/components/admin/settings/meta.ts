/**
 * How the portal edits each setting the API defines (backend
 * setting-definitions.ts, PRD §40). The API validates every value; these
 * bounds only shape the inputs. Keys the portal does not know yet fall back
 * to a JSON editor.
 */
export type SettingKind =
  | { kind: 'int'; unit: IntUnit; min: number; max: number }
  | { kind: 'percentBp'; min: number; max: number }
  | { kind: 'money'; min: number; max: number }
  | { kind: 'boolean' }
  | { kind: 'enum'; options: readonly ('WEEKLY' | 'MONTHLY')[] }
  | {
      kind: 'intList';
      unit: 'minutes';
      min: number;
      max: number;
      maxItems: number;
      minItems: number;
    }
  | { kind: 'version' }
  | { kind: 'scoring' };

export type IntUnit =
  'years' | 'days' | 'hours' | 'minutes' | 'seconds' | 'count' | 'percent' | 'weeks';

const int = (unit: IntUnit, min: number, max: number): SettingKind => ({
  kind: 'int',
  unit,
  min,
  max,
});
const version: SettingKind = { kind: 'version' };

export const SETTING_META = {
  'students.adultAge': int('years', 13, 21),
  'students.minSelfRegistrationAge': int('years', 5, 18),
  'students.minChildAge': int('years', 2, 12),
  'students.guardianLinkDays': int('days', 1, 30),
  'teachers.reapplicationDays': int('days', 0, 3650),
  'teachers.interviewScoring': { kind: 'scoring' },
  'teachers.formerStudentAccessDays': int('days', 0, 365),
  'finance.commissionBasisPoints': { kind: 'percentBp', min: 0, max: 10_000 },
  'finance.settlementCycle': { kind: 'enum', options: ['WEEKLY', 'MONTHLY'] },
  'finance.settlementHoldDays': int('days', 0, 60),
  'finance.minPayoutMinor': { kind: 'money', min: 0, max: 100_000_000 },
  'finance.verificationSlaHours': int('hours', 1, 168),
  'finance.firstClassAlertHours': int('hours', 1, 72),
  'trial.enabled': { kind: 'boolean' },
  'trial.durationMinutes': int('minutes', 10, 60),
  'trial.perStudent': int('count', 0, 10),
  'trial.priceMinor': { kind: 'money', min: 0, max: 10_000_000 },
  'booking.allowedDurations': {
    kind: 'intList',
    unit: 'minutes',
    min: 15,
    max: 120,
    minItems: 1,
    maxItems: 6,
  },
  'booking.requestTtlHours': int('hours', 1, 168),
  'booking.paymentHoldHours': int('hours', 1, 168),
  'booking.minLeadHours': int('hours', 0, 168),
  'booking.periodWeeks': int('weeks', 1, 12),
  'booking.monthlyBaseSessionsPerWeek': int('count', 1, 7),
  'booking.monthlyBaseDurationMinutes': int('minutes', 15, 120),
  'booking.renewalNoticeSessions': int('count', 1, 20),
  'reviews.minCompletedSessions': int('count', 0, 50),
  'cancellation.noticeHours': int('hours', 0, 336),
  'cancellation.feeBasisPoints': { kind: 'percentBp', min: 0, max: 10_000 },
  'classes.earlyJoinMinutes': int('minutes', 0, 60),
  'attendance.graceMinutes': int('minutes', 0, 60),
  'attendance.lateThresholdMinutes': int('minutes', 0, 60),
  'attendance.minEligiblePercent': int('percent', 1, 100),
  'attendance.studentNoShowPaysTeacher': { kind: 'boolean' },
  'notifications.reminderOffsetsMinutes': {
    kind: 'intList',
    unit: 'minutes',
    min: 1,
    max: 10_080,
    minItems: 0,
    maxItems: 6,
  },
  'moderation.showObserverPresence': { kind: 'boolean' },
  'otp.ttlMinutes': int('minutes', 1, 60),
  'otp.maxAttempts': int('count', 1, 10),
  'otp.resendSeconds': int('seconds', 10, 600),
  'security.alertWindowMinutes': int('minutes', 5, 1_440),
  'security.failedLoginThreshold': int('count', 3, 1_000),
  'security.otpFailureThreshold': int('count', 3, 1_000),
  'security.accessDeniedThreshold': int('count', 3, 1_000),
  // 0 keeps the data: the retention periods are a business decision (PRD §28).
  'retention.phoneCodesDays': int('days', 0, 3_650),
  'retention.deliveryContentDays': int('days', 0, 3_650),
  'retention.securityEventsDays': int('days', 0, 3_650),
  'retention.rejectedApplicantDocumentsDays': int('days', 0, 3_650),
  'legal.termsVersion': version,
  'legal.privacyVersion': version,
  'legal.monitoringVersion': version,
  'legal.guardianConsentVersion': version,
  'legal.teacherAgreementVersion': version,
  'legal.codeOfConductVersion': version,
  'legal.bookingAgreementVersion': version,
} as const satisfies Record<string, SettingKind>;

export type KnownSettingKey = keyof typeof SETTING_META;

export function isKnownSetting(key: string): key is KnownSettingKey {
  return Object.hasOwn(SETTING_META, key);
}

/** Sections of the settings page, in the order of the PRD's policy list. */
export const SETTING_GROUPS = [
  'teachers',
  'students',
  'booking',
  'trial',
  'finance',
  'cancellation',
  'classes',
  'attendance',
  'reviews',
  'notifications',
  'moderation',
  'otp',
  'security',
  'retention',
  'legal',
] as const;
export type SettingGroup = (typeof SETTING_GROUPS)[number];

export function groupOf(key: string): SettingGroup | 'other' {
  const prefix = key.split('.')[0];
  return (SETTING_GROUPS as readonly string[]).includes(prefix ?? '')
    ? (prefix as SettingGroup)
    : 'other';
}

export const FLAG_KEYS = ['classroom.recording', 'payments.gateways', 'reviews'] as const;
export type KnownFlagKey = (typeof FLAG_KEYS)[number];

export function isKnownFlag(key: string): key is KnownFlagKey {
  return (FLAG_KEYS as readonly string[]).includes(key);
}
