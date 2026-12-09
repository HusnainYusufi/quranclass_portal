'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/api/errors';
import {
  applyCredit,
  completeUpload,
  createUpload,
  PAYMENT_METHODS,
  submitPaymentProof,
} from '@/lib/api/invoices';
import { runAction } from '@/lib/api/run-action';
import { DOCUMENT_CONTENT_TYPES, type UploadTicket } from '@/lib/api/types';

const uploadSchema = z.object({
  purpose: z.enum(['PAYMENT_PROOF', 'TICKET_ATTACHMENT']),
  contentType: z.enum(DOCUMENT_CONTENT_TYPES),
  sizeBytes: z
    .int()
    .min(1)
    .max(10 * 1024 * 1024),
  fileName: z.string().trim().min(1).max(200).optional(),
});

/** POST /files/uploads: the browser then PUTs the bytes straight to storage. */
export async function createLearnerUploadAction(
  input: unknown,
): Promise<ActionResult<UploadTicket>> {
  return runAction(uploadSchema, input, createUpload);
}

/** POST /files/:id/complete once the bytes are stored; returns the file id. */
export async function completeLearnerUploadAction(fileId: unknown): Promise<ActionResult<string>> {
  return runAction(z.uuid(), fileId, async (value) => (await completeUpload(value)).id);
}

const proofSchema = z.object({
  idempotencyKey: z.uuid(),
  invoiceId: z.uuid(),
  method: z.enum(PAYMENT_METHODS),
  transactionRef: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[\w./-]+$/),
  amountMinor: z.int().positive(),
  paidAt: z.iso.datetime({ offset: true }),
  proofFileId: z.uuid(),
  note: z.string().trim().max(1000).optional(),
  paymentAccountId: z.uuid().optional(),
});

/** POST /payments/proof. Finance verifies the funds arrived before classes are confirmed. */
export async function submitProofAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    proofSchema,
    input,
    async ({ idempotencyKey, ...body }) => {
      await submitPaymentProof(body, idempotencyKey);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /invoices/:id/apply-credit: class credit pays as much of the invoice as it covers. */
export async function applyCreditAction(input: unknown): Promise<ActionResult<number>> {
  return runAction(
    z.object({ invoiceId: z.uuid(), idempotencyKey: z.uuid() }),
    input,
    async ({ invoiceId, idempotencyKey }) =>
      (await applyCredit(invoiceId, idempotencyKey)).appliedMinor,
    { refreshPage: true },
  );
}
