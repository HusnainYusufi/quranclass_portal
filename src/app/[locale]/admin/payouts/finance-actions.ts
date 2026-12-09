'use server';

import { z } from 'zod';
import {
  approveAdjustment,
  approvePayoutBatch,
  cancelAdjustment,
  getPayoutProofUrl,
  rejectAdjustment,
  requestAdjustment,
} from '@/lib/api/admin-finance';
import type { ActionResult } from '@/lib/api/errors';
import { CORRECTION_ACCOUNTS } from '@/lib/api/finance-shared';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();
const key = z.uuid();
const reason = z.string().trim().min(3).max(1000);
const amount = z.int().min(1).max(1_000_000_000);

/** POST /admin/adjustments: a request that a second staff member must approve (AC-26). */
export async function requestAdjustmentAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('kind', [
      z.object({
        kind: z.enum(['TEACHER_CLAWBACK', 'TEACHER_CREDIT']),
        teacherId: id,
        amountMinor: amount,
        reason,
        idempotencyKey: key,
      }),
      z.object({
        kind: z.literal('PAYER_CREDIT'),
        payerId: id,
        amountMinor: amount,
        reason,
        idempotencyKey: key,
      }),
      z.object({
        kind: z.literal('CORRECTION'),
        lines: z
          .array(
            z.object({
              account: z.enum(CORRECTION_ACCOUNTS),
              amountMinor: z.int().min(-1_000_000_000).max(1_000_000_000),
            }),
          )
          .min(2)
          .max(10),
        reason,
        idempotencyKey: key,
      }),
    ]),
    input,
    async ({ idempotencyKey, ...body }) => {
      await requestAdjustment(body, idempotencyKey);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/adjustments/:id/{approve|reject|cancel}. */
export async function decideAdjustmentAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('action', [
      z.object({
        action: z.literal('approve'),
        adjustmentId: id,
        note: z.string().trim().max(1000).optional(),
        idempotencyKey: key,
      }),
      z.object({ action: z.literal('reject'), adjustmentId: id, reason }),
      z.object({ action: z.literal('cancel'), adjustmentId: id }),
    ]),
    input,
    async (body) => {
      if (body.action === 'approve') {
        await approveAdjustment(body.adjustmentId, body.note || undefined, body.idempotencyKey);
      } else if (body.action === 'reject') {
        await rejectAdjustment(body.adjustmentId, body.reason);
      } else {
        await cancelAdjustment(body.adjustmentId);
      }
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/payouts/batches/:cycleKey/approve: the settlement cycle's payout batch. */
export async function approveBatchAction(
  input: unknown,
): Promise<ActionResult<{ approved: number; skipped: number }>> {
  return runAction(
    z.object({ cycleKey: z.string().regex(/^\d{4}-(W\d{2}|\d{2})$/) }),
    input,
    async ({ cycleKey }) => {
      const result = await approvePayoutBatch(cycleKey);
      return { approved: result.approved, skipped: result.skipped };
    },
    { refreshPage: true },
  );
}

/** GET /admin/payouts/:id/proof: a five-minute link, opened in a new tab. */
export async function payoutProofUrlAction(payoutId: unknown): Promise<ActionResult<string>> {
  return runAction(id, payoutId, async (value) => (await getPayoutProofUrl(value)).url);
}
