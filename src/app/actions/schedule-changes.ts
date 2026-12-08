'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  acceptRequestWithAgreement,
  answerScheduleChange,
  declineScheduleChange,
  previewRequestAgreement,
  proposeScheduleChange,
  type AgreementPreview,
} from '@/lib/api/scheduling';

const id = z.uuid();
const refresh = { refreshPage: true } as const;

const proposeSchema = z.object({
  bookingId: id,
  idempotencyKey: z.uuid(),
  weeklySlots: z
    .array(z.object({ weekday: z.int().min(1).max(7), startMinute: z.int().min(0).max(1439) }))
    .min(1)
    .max(7),
  effectiveFrom: z.iso.date(),
  reason: z.string().trim().max(1000).optional(),
});

/** POST /bookings/:id/schedule-changes: new weekly times from a date on, for the other side to answer. */
export async function proposeScheduleChangeAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    proposeSchema,
    input,
    async ({ bookingId, idempotencyKey, ...body }) => {
      await proposeScheduleChange(bookingId, body, idempotencyKey);
      return null;
    },
    refresh,
  );
}

const answerSchema = z.object({ changeId: id, answer: z.enum(['accept', 'withdraw']) });

export async function answerScheduleChangeAction(
  input: unknown,
): Promise<ActionResult<{ movedCount: number | null }>> {
  return runAction(
    answerSchema,
    input,
    async ({ changeId, answer }) => {
      const change = await answerScheduleChange(changeId, answer);
      return { movedCount: change.movedCount };
    },
    refresh,
  );
}

export async function declineScheduleChangeAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ changeId: id, reason: z.string().trim().min(3).max(1000) }),
    input,
    async ({ changeId, reason }) => {
      await declineScheduleChange(changeId, reason);
      return null;
    },
    refresh,
  );
}

/** GET /bookings/requests/:id/agreement-preview, for the Ustad to read before accepting. */
export async function previewRequestAgreementAction(
  requestId: string,
): Promise<ActionResult<AgreementPreview>> {
  return runAction(id, requestId, previewRequestAgreement);
}

/** Accepts a request, naming the agreement version the Ustad read. */
export async function acceptRequestWithAgreementAction(
  input: unknown,
): Promise<ActionResult<{ bookingId: string | null }>> {
  return runAction(
    z.object({ requestId: id, agreementVersion: z.string().trim().min(1).max(40) }),
    input,
    async ({ requestId, agreementVersion }) => {
      const request = await acceptRequestWithAgreement(requestId, agreementVersion);
      return { bookingId: request.bookingId };
    },
    refresh,
  );
}
