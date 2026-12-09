'use server';

import { z } from 'zod';
import { bulkTickets } from '@/lib/api/admin-platform';
import type { BulkResult } from '@/lib/api/admin-platform-shared';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const bulkSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(100),
  action: z.enum(['resolve', 'close', 'assign_me']),
});

/** Resolves, closes or takes several tickets; one result per ticket. */
export async function bulkTicketsAction(input: unknown): Promise<ActionResult<BulkResult>> {
  return runAction(bulkSchema, input, ({ ids, action }) => bulkTickets(ids, action), {
    refreshPage: true,
  });
}
