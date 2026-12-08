import 'server-only';
import { apiRequest } from './client';
import type { Specialization } from './types';

/**
 * Staff reports (backend reporting module). Dates are calendar dates in the
 * report's time zone; money is one total per currency in minor units; rates
 * are basis points (10000 = 100%), null when there was nothing to measure.
 */

const auth = 'required' as const;
const TZ = 'Asia/Karachi';

export interface Money {
  currency: string;
  amountMinor: number;
}

export interface ReportRange {
  from: string;
  to: string;
  timeZone: string;
}

export interface OverviewReport {
  generatedAt: string;
  timeZone: string;
  students: { registered: number; active: number };
  activeUstads: number;
  pendingApplications: number;
  pendingPayments: { count: number; amounts: Money[] };
  payoutsPending: { count: number; amounts: Money[] };
  bookingsByStatus: Record<string, number>;
  classesTodayByStatus: Record<string, number>;
  last30Days: {
    finalized: number;
    completed: number;
    noShows: number;
    attendanceRateBp: number | null;
    noShowRateBp: number | null;
  };
  revenueThisMonth: Money[];
  /** Business KPIs over the last `days` days (PRD §31). */
  kpis: BusinessKpis;
}

export interface BusinessKpis {
  days: number;
  bookingConversionBp: number | null;
  firstClassAttendanceBp: number | null;
  monthlyRetentionBp: number | null;
  teacherUtilizationBp: number | null;
  averageVerifyHours: number | null;
  averageRevenuePerStudent: Money[];
  completionBp: number | null;
  teacherNoShowBp: number | null;
  satisfaction: number | null;
}

export interface FinanceTotals {
  currency: string;
  cashInMinor: number;
  revenueMinor: number;
  refundsMinor: number;
  payoutsMinor: number;
  netCashMinor: number;
}

export interface FinanceReport {
  range: ReportRange;
  months: { month: string; totals: FinanceTotals[] }[];
  totals: FinanceTotals[];
}

export interface ClassOutcomes {
  completed: number;
  studentNoShows: number;
  ustadNoShows: number;
  bothAbsent: number;
  interrupted: number;
}

export interface ClassesReport {
  range: ReportRange;
  sessions: ClassOutcomes & {
    underReview: number;
    cancelled: number;
    rescheduled: number;
    interruptionEvents: number;
    attendanceRateBp: number | null;
  };
  byDay: (ClassOutcomes & { date: string })[];
  quality: {
    samples: number;
    sessionsSampled: number;
    avgRttMs: number | null;
    p95RttMs: number | null;
    avgJitterMs: number | null;
    avgPacketLossBp: number | null;
    poorShareBp: number | null;
    audioOnlyShareBp: number | null;
  };
  /** Classroom join telemetry: tap on Join to connected, participants only. */
  joins: {
    attempts: number;
    failures: number;
    failureRateBp: number | null;
    p50JoinMs: number | null;
    p95JoinMs: number | null;
    relayShareBp: number | null;
    tcpShareBp: number | null;
    weakNetworkShareBp: number | null;
  };
}

export const TEACHER_REPORT_STATUSES = [
  'PENDING_AGREEMENT',
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED',
] as const;
export type TeacherReportStatus = (typeof TEACHER_REPORT_STATUSES)[number];

export interface TeacherReportRow {
  teacherId: string;
  displayName: string;
  status: string;
  rank: string | null;
  currency: string;
  rating: { average: number | null; count: number };
  lifetimeCompletedClasses: number;
  completed: number;
  ustadNoShows: number;
  studentNoShows: number;
  earnedNetMinor: number;
  commissionMinor: number;
  pendingBalanceMinor: number;
  availableBalanceMinor: number;
  /** Stored 90-day quality score (0–100), for service improvement only. */
  qualityScore: number | null;
}

export interface TeachersReport {
  items: TeacherReportRow[];
  nextCursor: string | null;
  range: ReportRange;
}

export interface RangeInput {
  from?: string;
  to?: string;
}

export function getOverviewReport(): Promise<OverviewReport> {
  return apiRequest('/admin/reports/overview', { query: { tz: TZ }, auth });
}

export function getFinanceReport(range: RangeInput): Promise<FinanceReport> {
  return apiRequest('/admin/reports/finance', { query: { ...range, tz: TZ }, auth });
}

export function getClassesReport(range: RangeInput): Promise<ClassesReport> {
  return apiRequest('/admin/reports/classes', { query: { ...range, tz: TZ }, auth });
}

export function getTeachersReport(
  query: RangeInput & {
    q?: string;
    status?: TeacherReportStatus;
    specialization?: Specialization;
    cursor?: string;
    limit?: number;
  },
): Promise<TeachersReport> {
  return apiRequest('/admin/reports/teachers', { query: { ...query, tz: TZ }, auth });
}

// ── PRD §31 reports: acquisition, funnel, retention, utilization, support,
// reviews, learner performance ───────────────────────────────────────────

/** Filters shared by the newer reports; each report applies the ones that fit. */
export interface ReportFilters extends RangeInput {
  teacherId?: string;
  studentId?: string;
  specialization?: Specialization;
  country?: string;
  packageId?: string;
}

export interface AcquisitionReport {
  range: ReportRange;
  students: {
    registered: number;
    phoneVerified: number;
    onboarded: number;
    converted: number;
    conversionRateBp: number | null;
  };
  byWeek: { week: string; registered: number; onboarded: number; converted: number }[];
  teachers: {
    submitted: number;
    approved: number;
    rejected: number;
    inReview: number;
    approvalRateBp: number | null;
    medianDaysToDecision: number | null;
  };
}

export interface FunnelBreakdownRow {
  key: string;
  label: string | null;
  requests: number;
  accepted: number;
  confirmed: number;
}

export interface BookingsReport {
  range: ReportRange;
  requests: {
    created: number;
    accepted: number;
    declined: number;
    expired: number;
    withdrawn: number;
    pending: number;
    acceptanceRateBp: number | null;
  };
  bookings: {
    created: number;
    confirmed: number;
    cancelled: number;
    expired: number;
    conversionRateBp: number | null;
    cancellationRateBp: number | null;
  };
  bySpecialization: FunnelBreakdownRow[];
  byPackage: FunnelBreakdownRow[];
}

export interface RetentionReport {
  range: ReportRange;
  months: {
    month: string;
    activeStudents: number;
    renewalsDue: number;
    renewed: number;
    churned: number;
    retentionBp: number | null;
  }[];
  totals: { renewalsDue: number; renewed: number; churned: number; retentionBp: number | null };
}

export interface UtilizationReport {
  range: ReportRange;
  totals: { availableMinutes: number; bookedMinutes: number; utilizationBp: number | null };
  items: {
    teacherId: string;
    displayName: string;
    availableMinutes: number;
    bookedMinutes: number;
    completedMinutes: number;
    utilizationBp: number | null;
  }[];
}

export interface SupportReport {
  range: ReportRange;
  opened: number;
  resolved: number;
  openNow: number;
  byCategory: { category: string; opened: number; open: number }[];
  byPriority: {
    priority: string;
    opened: number;
    responded: number;
    withinTarget: number;
    targetMinutes: number;
  }[];
  firstResponse: {
    responded: number;
    medianMinutes: number | null;
    p90Minutes: number | null;
    withinTargetBp: number | null;
  };
  resolution: { resolved: number; medianHours: number | null; p90Hours: number | null };
  complaints: { verified: number; notVerified: number; undecided: number };
}

export interface ReviewDimensionAverages {
  teachingQuality: number | null;
  quranKnowledge: number | null;
  communication: number | null;
  punctuality: number | null;
  professionalism: number | null;
}

export interface ReviewsReport {
  range: ReportRange;
  published: number;
  hidden: number;
  average: number | null;
  distribution: { stars: number; count: number }[];
  dimensions: ReviewDimensionAverages;
  byMonth: { month: string; count: number; average: number | null }[];
}

export interface StudentReportRow {
  studentId: string;
  fullName: string;
  country: string | null;
  learningObjective: Specialization;
  currentLevel: string;
  completed: number;
  studentNoShows: number;
  finalized: number;
  attendanceRateBp: number | null;
  assessmentsSubmitted: number;
  passed: number;
  needsRevision: number;
  lastAssessmentAt: string | null;
  certificates: number;
}

export interface StudentsReport {
  range: ReportRange;
  items: StudentReportRow[];
  nextCursor: string | null;
}

const report = <T>(path: string, query: object) =>
  apiRequest<T>(`/admin/reports/${path}`, { query: { ...query, tz: TZ }, auth });

export const getAcquisitionReport = (q: ReportFilters) =>
  report<AcquisitionReport>('acquisition', q);
export const getBookingsReport = (q: ReportFilters) => report<BookingsReport>('bookings', q);
export const getRetentionReport = (q: ReportFilters) => report<RetentionReport>('retention', q);
export const getUtilizationReport = (q: ReportFilters) =>
  report<UtilizationReport>('utilization', q);
export const getSupportReport = (q: ReportFilters) => report<SupportReport>('support', q);
export const getReviewsReport = (q: ReportFilters) => report<ReviewsReport>('reviews', q);
export const getStudentsReport = (
  q: ReportFilters & { q?: string; cursor?: string; limit?: number },
) => report<StudentsReport>('students', q);
