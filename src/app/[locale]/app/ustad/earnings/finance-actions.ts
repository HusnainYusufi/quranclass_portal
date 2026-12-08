'use server';

import { z } from 'zod';
import { getOwnPayoutProofUrl } from '@/lib/api/earnings';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** GET /withdrawals/:id/proof: a five-minute link to the transfer proof. */
export async function ownPayoutProofUrlAction(payoutId: unknown): Promise<ActionResult<string>> {
  return runAction(z.uuid(), payoutId, async (id) => (await getOwnPayoutProofUrl(id)).url);
}
