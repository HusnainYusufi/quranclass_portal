/**
 * Client-safe finance constants (no server imports), mirroring the backend
 * finance contracts: ledger adjustments, class credit, disputes.
 */

export const ADJUSTMENT_KINDS = [
  'TEACHER_CLAWBACK',
  'TEACHER_CREDIT',
  'PAYER_CREDIT',
  'CORRECTION',
] as const;
export type AdjustmentKind = (typeof ADJUSTMENT_KINDS)[number];

export const ADJUSTMENT_STATUSES = ['REQUESTED', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export type AdjustmentStatus = (typeof ADJUSTMENT_STATUSES)[number];

/** Accounts a CORRECTION may move money between (Ustad and credit balances have their own kinds). */
export const CORRECTION_ACCOUNTS = [
  'PLATFORM_CASH',
  'DEFERRED_REVENUE',
  'PLATFORM_REVENUE',
  'REFUNDS_PAYABLE',
] as const;
export type CorrectionAccount = (typeof CORRECTION_ACCOUNTS)[number];

export const CREDIT_KINDS = [
  'CANCELLATION',
  'SESSION_NOT_DELIVERED',
  'LATE_VERIFICATION',
  'PAID_AFTER_RELEASE',
  'GOODWILL',
  'DISPUTE',
  'APPLIED',
] as const;
export type CreditKind = (typeof CREDIT_KINDS)[number];

export const DISPUTE_STATUSES = ['OPEN', 'RESOLVED'] as const;
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number];

export const DISPUTE_RESOLUTIONS = ['NO_ACTION', 'REFUND', 'CREDIT'] as const;
export type DisputeResolution = (typeof DISPUTE_RESOLUTIONS)[number];

export const SETTLE_OUTCOMES = ['REFUND', 'CREDIT'] as const;
export type SettleOutcome = (typeof SETTLE_OUTCOMES)[number];

/** CSV downloads served by the portal's /api/finance/csv route. */
export const CSV_KINDS = ['statement', 'earnings', 'reconciliation'] as const;
export type CsvKind = (typeof CSV_KINDS)[number];

/** `/api/finance/csv?kind=…&from=…&to=…`, for a download link. */
export function csvHref(
  kind: CsvKind,
  params: { from?: string; to?: string; paymentAccountId?: string },
): string {
  const query = new URLSearchParams({ kind });
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  return `/api/finance/csv?${query.toString()}`;
}
