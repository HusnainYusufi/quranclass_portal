'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  createTicket,
  getAttachmentUrl,
  replyToTicket,
  TICKET_CATEGORIES,
} from '@/lib/api/support';

const attachmentIds = z.array(z.uuid()).max(5);

const createSchema = z.object({
  category: z.enum(TICKET_CATEGORIES),
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(1).max(5000),
  sessionId: z.uuid().optional(),
  bookingId: z.uuid().optional(),
  attachmentIds,
});

/** POST /support/tickets; returns the new ticket's id. */
export async function createTicketAction(input: unknown): Promise<ActionResult<string>> {
  return runAction(createSchema, input, async (body) => (await createTicket(body)).id);
}

const replySchema = z.object({
  ticketId: z.uuid(),
  body: z.string().trim().min(1).max(5000),
  attachmentIds,
});

/** POST /support/tickets/:id/messages. */
export async function replyAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    replySchema,
    input,
    async ({ ticketId, ...body }) => {
      await replyToTicket(ticketId, body);
      return null;
    },
    { refreshPage: true },
  );
}

const attachmentSchema = z.object({ ticketId: z.uuid(), fileId: z.uuid() });

/** A short-lived download link for one attachment on the caller's own ticket. */
export async function attachmentUrlAction(input: unknown): Promise<ActionResult<string>> {
  return runAction(
    attachmentSchema,
    input,
    async ({ ticketId, fileId }) => (await getAttachmentUrl(ticketId, fileId)).url,
  );
}
