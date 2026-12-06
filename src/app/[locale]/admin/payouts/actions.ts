'use server';

import { z } from 'zod';
import {
  approvePayout,
  cancelRefund,
  markPayoutPaid,
  markRefundPaid,
  PAYMENT_METHODS,
  rejectPayout,
} from '@/lib/api/admin-finance';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();
const reason = z.string().trim().min(3).max(1000);
const reference = z.string().trim().min(1).max(120);

/** POST /admin/payouts/:id/{approve|reject|mark-paid} (PRD §10). */
export async function payoutAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('action', [
      z.object({ action: z.literal('approve'), payoutId: id }),
      z.object({ action: z.literal('reject'), payoutId: id, reason }),
      z.object({ action: z.literal('mark-paid'), payoutId: id, reference }),
    ]),
    input,
    async (body) => {
      if (body.action === 'approve') await approvePayout(body.payoutId);
      else if (body.action === 'reject') await rejectPayout(body.payoutId, body.reason);
      else await markPayoutPaid(body.payoutId, body.reference);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/refunds/:id/{mark-paid|cancel}. */
export async function refundAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.discriminatedUnion('action', [
      z.object({
        action: z.literal('mark-paid'),
        refundId: id,
        method: z.enum(PAYMENT_METHODS),
        reference,
      }),
      z.object({ action: z.literal('cancel'), refundId: id, reason }),
    ]),
    input,
    async (body) => {
      if (body.action === 'mark-paid') {
        await markRefundPaid(body.refundId, { method: body.method, reference: body.reference });
      } else {
        await cancelRefund(body.refundId, body.reason);
      }
      return null;
    },
    { refreshPage: true },
  );
}
