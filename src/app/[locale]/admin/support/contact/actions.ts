'use server';

import { z } from 'zod';
import { updateContactMessage } from '@/lib/api/contact';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { CONTACT_STATUSES } from '@/lib/contact-shared';

const updateSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(CONTACT_STATUSES).optional(),
    staffNote: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((body) => body.status !== undefined || body.staffNote !== undefined);

/** PATCH /admin/support/contact-messages/:id: status and the internal note (audited by the API). */
export async function updateContactMessageAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    updateSchema,
    input,
    async ({ id, ...body }) => {
      await updateContactMessage(id, body);
      return null;
    },
    { refreshPage: true },
  );
}
