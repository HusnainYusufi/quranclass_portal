'use server';

import { z } from 'zod';
import { openDispute, resolveDispute, settleUnapplied } from '@/lib/api/admin-finance';
import type { ActionResult } from '@/lib/api/errors';
import { DISPUTE_RESOLUTIONS, SETTLE_OUTCOMES } from '@/lib/api/finance-shared';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();
const key = z.uuid();
const text = z.string().trim().min(3).max(1000);

/** POST /admin/disputes: the invoice is DISPUTED and the booking's Ustad earnings are held. */
export async function openDisputeAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ invoiceId: id, paymentId: id.optional(), reason: text, idempotencyKey: key }),
    input,
    async ({ idempotencyKey, ...body }) => {
      await openDispute(body, idempotencyKey);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/disputes/:id/resolve: release the hold and, if decided, refund or credit. */
export async function resolveDisputeAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      disputeId: id,
      resolution: z.enum(DISPUTE_RESOLUTIONS),
      note: text,
      amountMinor: z.int().min(1).max(1_000_000_000).optional(),
      idempotencyKey: key,
    }),
    input,
    async ({ disputeId, idempotencyKey, ...body }) => {
      await resolveDispute(disputeId, body, idempotencyKey);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/finance/unapplied/:invoiceId/settle: refund it, or return it as class credit. */
export async function settleUnappliedAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      invoiceId: id,
      outcome: z.enum(SETTLE_OUTCOMES),
      note: text,
      idempotencyKey: key,
    }),
    input,
    async ({ invoiceId, idempotencyKey, ...body }) => {
      await settleUnapplied(invoiceId, body, idempotencyKey);
      return null;
    },
    { refreshPage: true },
  );
}
