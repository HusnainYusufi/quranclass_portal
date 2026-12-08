import 'server-only';
import { apiSend } from './bookings';
import { apiRequest } from './client';
import type {
  AdjustmentKind,
  AdjustmentStatus,
  CorrectionAccount,
  CreditKind,
  DisputeResolution,
  DisputeStatus,
  SettleOutcome,
} from './finance-shared';
import type { Page } from './types';

/**
 * Staff finance API (backend finance module, ARCHITECTURE §5.5): payment
 * verification, invoices, payouts, refunds and the ledger. Amounts are integer
 * minor units (paisa for PKR).
 */

const auth = 'required' as const;

export const PAYMENT_METHODS = [
  'BANK_TRANSFER',
  'JAZZCASH',
  'EASYPAISA',
  'RAAST',
  'OTHER',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PENDING_VERIFICATION', 'APPROVED', 'REJECTED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INVOICE_STATUSES = [
  'UNPAID',
  'PENDING_VERIFICATION',
  'PAID',
  'OVERDUE',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'DISPUTED',
  'VOID',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYOUT_STATUSES = ['REQUESTED', 'APPROVED', 'PAID', 'REJECTED', 'CANCELLED'] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const REFUND_STATUSES = ['PENDING', 'PAID', 'CANCELLED'] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const JOURNAL_KINDS = [
  'PAYMENT_RECEIVED',
  'SESSION_EARNED',
  'REFUND_PAID',
  'PAYOUT_PAID',
  'EARNING_REVERSED',
  'ADJUSTMENT',
  'CREDIT_ISSUED',
  'CREDIT_APPLIED',
] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const LEDGER_ACCOUNTS = [
  'PLATFORM_CASH',
  'DEFERRED_REVENUE',
  'TEACHER_PAYABLE',
  'PLATFORM_REVENUE',
  'REFUNDS_PAYABLE',
  'CUSTOMER_CREDIT',
] as const;
export type LedgerAccount = (typeof LEDGER_ACCOUNTS)[number];

export interface Payment {
  id: string;
  invoiceId: string;
  method: PaymentMethod;
  transactionRef: string;
  amountMinor: number;
  currency: string;
  paidAt: string;
  status: PaymentStatus;
  payerNote: string | null;
  rejectionReason: string | null;
  verifiedAt: string | null;
  /** The platform account the money was sent to, if known. */
  paymentAccountId: string | null;
  createdAt: string;
}

export interface AdminPayment extends Payment {
  payerId: string;
  payer: { fullName: string; email: string | null; phone: string | null };
  invoice: {
    id: string;
    number: string;
    totalMinor: number;
    /** What the payment must cover: the total less class credit used. */
    amountDueMinor: number;
    currency: string;
    status: InvoiceStatus;
  };
  proofFileId: string;
  /** Earlier payments whose proof file had the same SHA-256. */
  duplicateProofOf: string[];
  receivedAmountMinor: number | null;
  statementRef: string | null;
  verifiedById: string | null;
}

export type BookingWarningCode = 'booking-released' | 'first-class-passed';

export interface AdminPaymentDetail extends AdminPayment {
  /** Presigned, valid 5 minutes, audited. Null while the file is being scanned. */
  proofUrl: string | null;
  paymentAccount: { id: string; title: string; method: PaymentMethod } | null;
  /** When staff were alerted that verification is overdue. */
  escalatedAt: string | null;
  /** Verifying would not simply confirm classes: the period was released, or a class already passed. */
  bookingWarning: {
    code: BookingWarningCode;
    bookingId: string;
    bookingStatus: string;
    periodStatus: string | null;
    firstClassAt: string | null;
  } | null;
}

export interface Invoice {
  id: string;
  number: string;
  payerId: string;
  bookingId: string | null;
  periodId: string | null;
  teacherId: string | null;
  description: string;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  refundedMinor: number;
  /** Class credit the payer used towards this invoice. */
  creditAppliedMinor: number;
  /** Value returned to the payer as class credit. */
  creditReturnedMinor: number;
  amountDueMinor: number;
  currency: string;
  couponCode: string | null;
  status: InvoiceStatus;
  dueAt: string;
  paidAt: string | null;
  voidedAt: string | null;
  createdAt: string;
}

export interface InvoiceDetail extends Invoice {
  payments: Payment[];
}

export interface AdminPayout {
  id: string;
  teacherId: string;
  amountMinor: number;
  currency: string;
  status: PayoutStatus;
  earningsCount: number;
  payoutAccount: {
    id: string;
    method: string;
    accountTitle: string;
    accountLast4: string;
    bankName: string | null;
  } | null;
  rejectionReason: string | null;
  decidedAt: string | null;
  paidAt: string | null;
  reference: string | null;
  hasProof: boolean;
  /** Settlement cycle of the request, e.g. 2026-W50 or 2026-12. */
  cycleKey: string | null;
  paidFromAccountId: string | null;
  createdAt: string;
  teacher: { id: string; displayName: string } | null;
}

export interface Refund {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  payerId: string;
  cancellationRequestId: string | null;
  amountMinor: number;
  currency: string;
  reason: string;
  status: RefundStatus;
  method: PaymentMethod | null;
  reference: string | null;
  paidAt: string | null;
  paidFromAccountId: string | null;
  /** Part of the refund for classes already delivered (charged to revenue). */
  deliveredMinor: number | null;
  createdAt: string;
}

export interface Journal {
  id: string;
  kind: JournalKind;
  referenceType: string;
  referenceId: string;
  memo: string | null;
  createdById: string | null;
  createdAt: string;
  entries: {
    account: LedgerAccount;
    teacherId: string | null;
    /** Debit positive, credit negative. */
    amountMinor: number;
    currency: string;
  }[];
}

export interface TrialBalance {
  currency: string;
  accounts: {
    account: LedgerAccount;
    debitMinor: number;
    creditMinor: number;
    balanceMinor: number;
  }[];
  /** Always zero for a healthy ledger. */
  totalMinor: number;
  teacherPayables: { teacherId: string; displayName: string | null; owedMinor: number }[];
}

interface PageQuery {
  cursor?: string;
  limit?: number;
}

// ── Payments ───────────────────────────────────────────────────────────────

export function listAdminPayments(
  query: PageQuery & { status?: PaymentStatus; q?: string },
): Promise<Page<AdminPayment>> {
  return apiRequest('/admin/payments', { query: { ...query }, auth });
}

export function getAdminPayment(id: string): Promise<AdminPaymentDetail> {
  return apiRequest(`/admin/payments/${encodeURIComponent(id)}`, { auth });
}

export function verifyPayment(
  id: string,
  body: { receivedAmountMinor: number; statementRef: string; paymentAccountId?: string },
): Promise<AdminPaymentDetail> {
  return apiRequest(`/admin/payments/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
    body,
    auth,
  });
}

export function rejectPayment(id: string, reason: string): Promise<AdminPaymentDetail> {
  return apiRequest(`/admin/payments/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Invoices ───────────────────────────────────────────────────────────────

export function listAdminInvoices(
  query: PageQuery & {
    status?: InvoiceStatus;
    payerId?: string;
    bookingId?: string;
    q?: string;
  },
): Promise<Page<Invoice>> {
  return apiRequest('/admin/invoices', { query: { ...query }, auth });
}

export function getAdminInvoice(id: string): Promise<InvoiceDetail> {
  return apiRequest(`/admin/invoices/${encodeURIComponent(id)}`, { auth });
}

// ── Payouts ────────────────────────────────────────────────────────────────

export function listAdminPayouts(
  query: PageQuery & {
    status?: PayoutStatus;
    teacherId?: string;
    cycleKey?: string;
    q?: string;
  },
): Promise<Page<AdminPayout>> {
  return apiRequest('/admin/payouts', { query: { ...query }, auth });
}

export function getAdminPayout(id: string): Promise<AdminPayout> {
  return apiRequest(`/admin/payouts/${encodeURIComponent(id)}`, { auth });
}

export function approvePayout(id: string): Promise<AdminPayout> {
  return apiRequest(`/admin/payouts/${encodeURIComponent(id)}/approve`, { method: 'POST', auth });
}

export function rejectPayout(id: string, reason: string): Promise<AdminPayout> {
  return apiRequest(`/admin/payouts/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function markPayoutPaid(
  id: string,
  body: { reference: string; proofFileId?: string; paidFromAccountId?: string },
): Promise<AdminPayout> {
  return apiRequest(`/admin/payouts/${encodeURIComponent(id)}/mark-paid`, {
    method: 'POST',
    body,
    auth,
  });
}

export interface FileUrl {
  url: string;
  expiresAt: string;
}

/** A short-lived, audited link to the payout proof. */
export function getPayoutProofUrl(id: string): Promise<FileUrl> {
  return apiRequest(`/admin/payouts/${encodeURIComponent(id)}/proof`, { auth });
}

/** Approves every requested withdrawal of one settlement cycle. */
export function approvePayoutBatch(
  cycleKey: string,
): Promise<{ cycleKey: string; approved: number; skipped: number }> {
  return apiRequest(`/admin/payouts/batches/${encodeURIComponent(cycleKey)}/approve`, {
    method: 'POST',
    auth,
  });
}

// ── Refunds ────────────────────────────────────────────────────────────────

export function listAdminRefunds(
  query: PageQuery & { status?: RefundStatus; q?: string },
): Promise<Page<Refund>> {
  return apiRequest('/admin/refunds', { query: { ...query }, auth });
}

export function createRefund(body: {
  invoiceId: string;
  amountMinor: number;
  reason: string;
}): Promise<Refund> {
  return apiRequest('/admin/refunds', { method: 'POST', body, auth });
}

export function markRefundPaid(
  id: string,
  body: { method: PaymentMethod; reference: string; paidFromAccountId?: string },
): Promise<Refund> {
  return apiRequest(`/admin/refunds/${encodeURIComponent(id)}/mark-paid`, {
    method: 'POST',
    body,
    auth,
  });
}

export function cancelRefund(id: string, reason: string): Promise<Refund> {
  return apiRequest(`/admin/refunds/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

// ── Ledger ─────────────────────────────────────────────────────────────────

export function listJournals(
  query: PageQuery & { kind?: JournalKind; referenceId?: string },
): Promise<Page<Journal>> {
  return apiRequest('/admin/ledger/journals', { query: { ...query }, auth });
}

export function getTrialBalance(): Promise<TrialBalance> {
  return apiRequest('/admin/ledger/trial-balance', { auth });
}

// ── Ledger adjustments (maker-checker) ─────────────────────────────────────

export interface AdjustmentLine {
  account: CorrectionAccount;
  /** Debit positive, credit negative. */
  amountMinor: number;
}

export interface Adjustment {
  id: string;
  kind: AdjustmentKind;
  status: AdjustmentStatus;
  teacher: { id: string; displayName: string } | null;
  payer: { id: string; fullName: string } | null;
  amountMinor: number;
  currency: string;
  lines: { account: LedgerAccount; amountMinor: number }[] | null;
  reason: string;
  requestedById: string;
  requestedByName: string | null;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  journalId: string | null;
  createdAt: string;
}

export type NewAdjustment =
  | {
      kind: 'TEACHER_CLAWBACK' | 'TEACHER_CREDIT';
      teacherId: string;
      amountMinor: number;
      reason: string;
    }
  | { kind: 'PAYER_CREDIT'; payerId: string; amountMinor: number; reason: string }
  | { kind: 'CORRECTION'; lines: AdjustmentLine[]; reason: string };

export function listAdjustments(
  query: PageQuery & { status?: AdjustmentStatus },
): Promise<Page<Adjustment>> {
  return apiRequest('/admin/adjustments', { query: { ...query }, auth });
}

export function requestAdjustment(
  body: NewAdjustment,
  idempotencyKey: string,
): Promise<Adjustment> {
  return apiSend('/admin/adjustments', { body, headers: { 'Idempotency-Key': idempotencyKey } });
}

export function approveAdjustment(
  id: string,
  note: string | undefined,
  idempotencyKey: string,
): Promise<Adjustment> {
  return apiSend(`/admin/adjustments/${encodeURIComponent(id)}/approve`, {
    body: note ? { note } : {},
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function rejectAdjustment(id: string, reason: string): Promise<Adjustment> {
  return apiRequest(`/admin/adjustments/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}

export function cancelAdjustment(id: string): Promise<Adjustment> {
  return apiRequest(`/admin/adjustments/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    auth,
  });
}

// ── Disputes ───────────────────────────────────────────────────────────────

export interface Dispute {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  payerId: string;
  payerName: string | null;
  paymentId: string | null;
  status: DisputeStatus;
  reason: string;
  previousStatus: InvoiceStatus;
  /** Ustad earnings held while the dispute is open. */
  heldEarnings: number;
  resolution: DisputeResolution | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  refundId: string | null;
  amountMinor: number;
  currency: string;
  createdAt: string;
}

export function listDisputes(
  query: PageQuery & { status?: DisputeStatus },
): Promise<Page<Dispute>> {
  return apiRequest('/admin/disputes', { query: { ...query }, auth });
}

export function openDispute(
  body: { invoiceId: string; paymentId?: string; reason: string },
  idempotencyKey: string,
): Promise<Dispute> {
  return apiSend('/admin/disputes', { body, headers: { 'Idempotency-Key': idempotencyKey } });
}

export function resolveDispute(
  id: string,
  body: { resolution: DisputeResolution; note: string; amountMinor?: number },
  idempotencyKey: string,
): Promise<Dispute> {
  return apiSend(`/admin/disputes/${encodeURIComponent(id)}/resolve`, {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

// ── Paid after release (unapplied money) ───────────────────────────────────

export interface UnappliedPayment {
  invoiceId: string;
  invoiceNumber: string;
  payerId: string;
  payerName: string | null;
  bookingId: string;
  bookingStatus: string;
  periodStatus: string;
  paidAt: string | null;
  totalMinor: number;
  unappliedMinor: number;
  pendingRefundMinor: number;
  currency: string;
}

export function listUnapplied(query: PageQuery): Promise<Page<UnappliedPayment>> {
  return apiRequest('/admin/finance/unapplied', { query: { ...query }, auth });
}

export function settleUnapplied(
  invoiceId: string,
  body: { outcome: SettleOutcome; note: string },
  idempotencyKey: string,
): Promise<UnappliedPayment> {
  return apiSend(`/admin/finance/unapplied/${encodeURIComponent(invoiceId)}/settle`, {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

// ── Reconciliation and credit ──────────────────────────────────────────────

export interface ReconciliationLine {
  type: 'PAYMENT' | 'REFUND' | 'PAYOUT';
  id: string;
  at: string;
  /** Positive money in, negative money out. */
  amountMinor: number;
  currency: string;
  method: string | null;
  reference: string | null;
  counterparty: string | null;
  documentNumber: string | null;
  paymentAccountId: string | null;
}

export interface Reconciliation {
  from: string;
  to: string;
  timeZone: string;
  accounts: {
    paymentAccountId: string | null;
    title: string | null;
    method: string | null;
    inMinor: number;
    outMinor: number;
    netMinor: number;
    lineCount: number;
  }[];
  lines: ReconciliationLine[];
  truncated: boolean;
}

export function getReconciliation(query: {
  from?: string;
  to?: string;
  paymentAccountId?: string;
}): Promise<Reconciliation> {
  return apiRequest('/admin/finance/reconciliation', { query: { ...query }, auth });
}

export interface CreditEntry {
  id: string;
  amountMinor: number;
  currency: string;
  kind: CreditKind;
  invoiceId: string | null;
  invoiceNumber: string | null;
  sessionId: string | null;
  note: string | null;
  createdAt: string;
}

export interface CreditAccount {
  payerId: string;
  currency: string;
  balanceMinor: number;
  items: CreditEntry[];
  nextCursor: string | null;
}

export function getAdminCredits(query: PageQuery & { payerId: string }): Promise<CreditAccount> {
  return apiRequest('/admin/finance/credits', { query: { ...query }, auth });
}
