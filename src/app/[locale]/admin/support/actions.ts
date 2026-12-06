'use server';

import { z } from 'zod';
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_TYPES,
  ATTACHMENTS_PER_MESSAGE,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  completeFileUpload,
  createTicketUpload,
  postStaffMessage,
  ticketAttachmentUrl,
  updateTicket,
} from '@/lib/api/admin-support';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import type { UploadTicket } from '@/lib/api/types';

const id = z.uuid();
const refreshPage = { refreshPage: true };

const messageSchema = z.object({
  id,
  body: z.string().trim().min(1).max(5000),
  internal: z.boolean(),
  attachmentIds: z.array(z.uuid()).max(ATTACHMENTS_PER_MESSAGE),
  /** Optional status to set after a public reply, for example waiting on the requester. */
  thenStatus: z.enum(TICKET_STATUSES).optional(),
});

/** Verifies the uploaded files, posts the message, then applies the follow-up status. */
export async function postMessageAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    messageSchema,
    input,
    async ({ id, body, internal, attachmentIds, thenStatus }) => {
      await Promise.all(attachmentIds.map((fileId) => completeFileUpload(fileId)));
      const ticket = await postStaffMessage(id, { body, internal, attachmentIds });
      if (thenStatus && ticket.status !== thenStatus)
        await updateTicket(id, { status: thenStatus });
      return undefined;
    },
    refreshPage,
  );
}

const changeSchema = z
  .object({
    id,
    status: z.enum(TICKET_STATUSES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    assigneeId: z.uuid().nullable().optional(),
  })
  .refine(
    (body) =>
      body.status !== undefined || body.priority !== undefined || body.assigneeId !== undefined,
  );

export async function updateTicketAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    changeSchema,
    input,
    async ({ id, ...change }) => {
      await updateTicket(id, change);
      return undefined;
    },
    refreshPage,
  );
}

/** A short-lived link to an attachment; the API logs who opened it. */
export async function attachmentUrlAction(input: unknown): Promise<ActionResult<{ url: string }>> {
  return runAction(z.object({ id, fileId: z.uuid() }), input, async ({ id, fileId }) => {
    const { url } = await ticketAttachmentUrl(id, fileId);
    return { url };
  });
}

export async function createAttachmentUploadAction(
  input: unknown,
): Promise<ActionResult<UploadTicket>> {
  return runAction(
    z.object({
      contentType: z.enum(ATTACHMENT_TYPES),
      sizeBytes: z.number().int().min(1).max(ATTACHMENT_MAX_BYTES),
      fileName: z.string().trim().min(1).max(200).optional(),
    }),
    input,
    createTicketUpload,
  );
}
