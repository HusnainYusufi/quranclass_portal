/**
 * Client-safe constants for staff reports and exports. Downloads go through
 * the portal's /api/export/csv route, which forwards the visitor's session.
 */

/** Reports with a CSV form: GET /admin/reports/:kind/csv. */
export const REPORT_CSV_KINDS = [
  'acquisition',
  'bookings',
  'retention',
  'utilization',
  'support',
  'reviews',
  'students',
  'finance',
  'classes',
  'teachers',
] as const;
export type ReportCsvKind = (typeof REPORT_CSV_KINDS)[number];

/** Admin lists with a CSV export: GET /admin/exports/:kind.csv. */
export const LIST_CSV_KINDS = [
  'payments',
  'invoices',
  'payouts',
  'bookings',
  'learners',
  'ustads',
  'tickets',
  'reviews',
] as const;
export type ListCsvKind = (typeof LIST_CSV_KINDS)[number];

/** Report filters kept in the URL and passed on to the API and the CSV. */
export const REPORT_FILTER_KEYS = [
  'from',
  'to',
  'teacherId',
  'studentId',
  'specialization',
  'country',
  'packageId',
  'q',
  'status',
] as const;
export type ReportFilterKey = (typeof REPORT_FILTER_KEYS)[number];
export type ReportFilterValues = Partial<Record<ReportFilterKey, string | undefined>>;

function href(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  return `/api/export/csv?${query.toString()}`;
}

/** Download link for a report's CSV with the filters on screen. */
export function reportCsvHref(kind: ReportCsvKind, filters: ReportFilterValues = {}): string {
  return href({ kind: `report.${kind}`, ...filters });
}

/** Download link for an admin list export (rows created in the range). */
export function listCsvHref(kind: ListCsvKind, range: { from?: string; to?: string } = {}): string {
  return href({ kind: `list.${kind}`, ...range });
}

/** Download link for a statement staff opened for a payer or an Ustad. */
export function staffStatementCsvHref(
  kind: 'payer' | 'ustad',
  id: string,
  range: { from?: string; to?: string } = {},
): string {
  return href({ kind: `statement.${kind}`, id, ...range });
}
