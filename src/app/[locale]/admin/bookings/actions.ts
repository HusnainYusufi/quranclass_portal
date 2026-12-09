'use server';

import { z } from 'zod';
import { approveCancellation, rejectCancellation } from '@/lib/api/admin-bookings';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** POST /admin/cancellations/:id/approve: cancels remaining classes and creates the refund (PRD §20). */
export async function approveCancellationAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({
      cancellationId: z.uuid(),
      refundMinor: z.int().min(0).max(100_000_000).optional(),
      creditMinor: z.int().min(0).max(100_000_000).optional(),
      waiveFee: z.boolean().optional(),
      note: z.string().trim().max(2000).optional(),
    }),
    input,
    async ({ cancellationId, ...body }) => {
      await approveCancellation(cancellationId, body);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /admin/cancellations/:id/reject: the booking continues. */
export async function rejectCancellationAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ cancellationId: z.uuid(), note: z.string().trim().min(3).max(2000) }),
    input,
    async ({ cancellationId, note }) => {
      await rejectCancellation(cancellationId, note);
      return null;
    },
    { refreshPage: true },
  );
}
