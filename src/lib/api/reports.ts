import 'server-only';
import { apiRequest } from './client';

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
    cursor?: string;
    limit?: number;
  },
): Promise<TeachersReport> {
  return apiRequest('/admin/reports/teachers', { query: { ...query, tz: TZ }, auth });
}
