'use server';

import { z } from 'zod';
import {
  getLiveBoard,
  resolveSession,
  terminateClass,
  type LiveBoard,
} from '@/lib/api/admin-classes';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();

/** The board polls this; the API answers with fresh state every call. */
export async function refreshBoardAction(): Promise<ActionResult<LiveBoard>> {
  return runAction(z.undefined(), undefined, () => getLiveBoard());
}

/** Emergency end (classes.terminate). The reason is audited; the API needs 10 characters. */
export async function terminateClassAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id, reason: z.string().trim().min(10).max(1000) }),
    input,
    async ({ id, reason }) => {
      await terminateClass(id, reason);
      return undefined;
    },
  );
}

/** Decide a class under review, both-absent or interrupted (bookings.manage). */
export async function resolveSessionAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      id,
      outcome: z.enum(['COMPLETED', 'CANCELLED', 'RESTORE']),
      reason: z.string().trim().min(3).max(1000),
      creditLearner: z.boolean().optional(),
    }),
    input,
    async ({ id, outcome, reason, creditLearner }) => {
      await resolveSession(id, {
        outcome,
        reason,
        ...(creditLearner && outcome === 'CANCELLED' ? { creditLearner: true } : {}),
      });
      return undefined;
    },
    { refreshPage: true },
  );
}
