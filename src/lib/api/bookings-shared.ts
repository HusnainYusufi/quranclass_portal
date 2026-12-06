/** Constants shared with Client Components (no server-only imports here). */

export const REPORT_CATEGORIES = [
  'CHILD_SAFETY',
  'TEACHER_COMPLAINT',
  'STUDENT_COMPLAINT',
  'TECHNICAL',
  'GENERAL',
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const CANCELLATION_REASONS = [
  'SCHEDULE_CONFLICT',
  'TEACHER_ISSUE',
  'STUDENT_ISSUE',
  'FINANCIAL',
  'QUALITY',
  'TECHNICAL',
  'SAFEGUARDING',
  'OTHER',
] as const;
export type CancellationReason = (typeof CANCELLATION_REASONS)[number];
