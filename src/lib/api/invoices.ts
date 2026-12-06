import 'server-only';
import { apiRequest } from './client';
import { apiSend, type InvoiceStatus } from './bookings';
import type { Page, UploadContentType, UploadedFile, UploadTicket } from './types';

export const PAYMENT_METHODS = [
  'BANK_TRANSFER',
  'JAZZCASH',
  'EASYPAISA',
  'RAAST',
  'OTHER',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';

/** Where payers send money (GET /payment-accounts, public). */
export interface PaymentAccount {
  id: string;
  method: PaymentMethod;
  title: string;
  accountName: string;
  accountNumber: string;
  iban: string | null;
  bankName: string | null;
  instructions: string | null;
  instructionsUr: string | null;
  active: boolean;
  sortOrder: number;
}

export interface PaymentView {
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

export interface InvoiceView {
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

export interface InvoiceDetailView extends InvoiceView {
  payments: PaymentView[];
}

export interface SubmitProofBody {
  invoiceId: string;
  method: PaymentMethod;
  transactionRef: string;
  amountMinor: number;
  paidAt: string;
  proofFileId: string;
  note?: string;
}

export function listInvoices(
  query: { status?: InvoiceStatus; cursor?: string; limit?: number } = {},
): Promise<Page<InvoiceView>> {
  return apiRequest<Page<InvoiceView>>('/invoices', {
    auth: 'required',
    query: { limit: 20, ...query },
  });
}

export function getInvoice(id: string): Promise<InvoiceDetailView> {
  return apiRequest<InvoiceDetailView>(`/invoices/${id}`, { auth: 'required' });
}

export function listPaymentAccounts(): Promise<PaymentAccount[]> {
  return apiRequest<PaymentAccount[]>('/payment-accounts');
}

/** POST /files/uploads for a payment proof or a support attachment. */
export function createUpload(input: {
  purpose: 'PAYMENT_PROOF' | 'TICKET_ATTACHMENT';
  contentType: UploadContentType;
  sizeBytes: number;
  fileName?: string;
}): Promise<UploadTicket> {
  return apiRequest<UploadTicket>('/files/uploads', {
    method: 'POST',
    body: input,
    auth: 'required',
  });
}

/** POST /files/:id/complete once the browser has PUT the bytes. */
export function completeUpload(fileId: string): Promise<UploadedFile> {
  return apiRequest<UploadedFile>(`/files/${fileId}/complete`, {
    method: 'POST',
    auth: 'required',
  });
}

/** POST /payments/proof with an Idempotency-Key. The amount must equal the invoice total. */
export function submitPaymentProof(
  body: SubmitProofBody,
  idempotencyKey: string,
): Promise<PaymentView> {
  return apiSend<PaymentView>('/payments/proof', {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}
