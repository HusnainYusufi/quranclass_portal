'use server';

import { z } from 'zod';
import { moderateReview } from '@/lib/api/admin-reviews';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** Hide a review from the Ustad's profile, or restore it. The reason is kept and audited. */
export async function moderateReviewAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      id: z.uuid(),
      action: z.enum(['hide', 'restore']),
      reason: z.string().trim().min(3).max(500),
    }),
    input,
    async ({ id, action, reason }) => {
      await moderateReview(id, action, reason);
      return undefined;
    },
    { refreshPage: true },
  );
}
