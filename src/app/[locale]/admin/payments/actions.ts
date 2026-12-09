'use server';

import { z } from 'zod';
import { createRefund, rejectPayment, verifyPayment } from '@/lib/api/admin-finance';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const reason = z.string().trim().min(3).max(1000);

/** POST /admin/payments/:id/verify: finance confirms the funds arrived (PRD §9). */
export async function verifyPaymentAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      paymentId: z.uuid(),
      receivedAmountMinor: z.int().min(1).max(1_000_000_000),
      statementRef: z.string().trim().min(1).max(120),
      paymentAccountId: z.uuid().optional(),
    }),
    input,
    async ({ paymentId, ...body }) => {
      await verifyPayment(paymentId, body);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/payments/:id/reject: the payer sees the reason and may resubmit. */
export async function rejectPaymentAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ paymentId: z.uuid(), reason }),
    input,
    async ({ paymentId, reason: text }) => {
      await rejectPayment(paymentId, text);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/refunds: a refund outside a cancellation, for example after a dispute. */
export async function createRefundAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      invoiceId: z.uuid(),
      amountMinor: z.int().min(1).max(1_000_000_000),
      reason,
    }),
    input,
    async (body) => {
      await createRefund(body);
      return null;
    },
    { refreshPage: true },
  );
}
