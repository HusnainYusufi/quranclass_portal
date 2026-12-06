import 'server-only';
import { apiRequest } from './client';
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
] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const LEDGER_ACCOUNTS = [
  'PLATFORM_CASH',
  'DEFERRED_REVENUE',
  'TEACHER_PAYABLE',
  'PLATFORM_REVENUE',
  'REFUNDS_PAYABLE',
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
  createdAt: string;
}

export interface AdminPayment extends Payment {
  payerId: string;
  payer: { fullName: string; email: string | null; phone: string | null };
  invoice: {
    id: string;
    number: string;
    totalMinor: number;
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

export interface AdminPaymentDetail extends AdminPayment {
  /** Presigned, valid 5 minutes, audited. Null while the file is being scanned. */
  proofUrl: string | null;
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
  query: PageQuery & { status?: PaymentStatus },
): Promise<Page<AdminPayment>> {
  return apiRequest('/admin/payments', { query: { ...query }, auth });
}

export function getAdminPayment(id: string): Promise<AdminPaymentDetail> {
  return apiRequest(`/admin/payments/${encodeURIComponent(id)}`, { auth });
}

export function verifyPayment(
  id: string,
  body: { receivedAmountMinor: number; statementRef: string },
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
  query: PageQuery & { status?: InvoiceStatus; payerId?: string; bookingId?: string },
): Promise<Page<Invoice>> {
  return apiRequest('/admin/invoices', { query: { ...query }, auth });
}

export function getAdminInvoice(id: string): Promise<InvoiceDetail> {
  return apiRequest(`/admin/invoices/${encodeURIComponent(id)}`, { auth });
}

// ── Payouts ────────────────────────────────────────────────────────────────

export function listAdminPayouts(
  query: PageQuery & { status?: PayoutStatus; teacherId?: string },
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

export function markPayoutPaid(id: string, reference: string): Promise<AdminPayout> {
  return apiRequest(`/admin/payouts/${encodeURIComponent(id)}/mark-paid`, {
    method: 'POST',
    body: { reference },
    auth,
  });
}

// ── Refunds ────────────────────────────────────────────────────────────────

export function listAdminRefunds(
  query: PageQuery & { status?: RefundStatus },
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
  body: { method: PaymentMethod; reference: string },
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
