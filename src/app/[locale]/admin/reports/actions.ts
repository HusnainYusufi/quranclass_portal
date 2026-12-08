'use server';

import { z } from 'zod';
import { recomputeTeacherQuality, setComplaintOutcome } from '@/lib/api/admin-reports-actions';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** Recomputes one Ustad's stored quality score now instead of at the daily run. */
export async function recomputeQualityAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ teacherId: z.uuid() }),
    input,
    async ({ teacherId }) => {
      await recomputeTeacherQuality(teacherId);
      return undefined;
    },
    { refreshPage: true },
  );
}

/** Records whether a complaint about an Ustad was substantiated, or clears the finding. */
export async function complaintOutcomeAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      ticketId: z.uuid(),
      outcome: z.enum(['VERIFIED', 'NOT_VERIFIED']).nullable(),
      note: z.string().trim().max(1000),
    }),
    input,
    async ({ ticketId, outcome, note }) => {
      await setComplaintOutcome(ticketId, { outcome, ...(outcome && note ? { note } : {}) });
      return undefined;
    },
    { refreshPage: true },
  );
}
