'use server';

import { z } from 'zod';
import {
  acceptAgreement,
  CANCELLATION_REASONS,
  requestCancellation,
  setAutoRenew,
  withdrawCancellation,
  withdrawRequest,
} from '@/lib/api/bookings';
import type { ActionResult } from '@/lib/api/errors';
import { createReview, updateReview } from '@/lib/api/reviews';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();

/** POST /bookings/requests/:id/withdraw while the Ustad has not answered. */
export async function withdrawRequestAction(requestId: string): Promise<ActionResult<null>> {
  return runAction(
    id,
    requestId,
    async (value) => {
      await withdrawRequest(value);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /bookings/:id/agreement/accept: the payer accepts the snapshot terms. */
export async function acceptAgreementAction(bookingId: string): Promise<ActionResult<null>> {
  return runAction(
    id,
    bookingId,
    async (value) => {
      await acceptAgreement(value);
      return null;
    },
    { refreshPage: true },
  );
}

const autoRenewSchema = z.object({ bookingId: id, enabled: z.boolean() });

export async function autoRenewAction(input: unknown): Promise<ActionResult<boolean>> {
  return runAction(
    autoRenewSchema,
    input,
    async ({ bookingId, enabled }) => {
      const booking = await setAutoRenew(bookingId, enabled);
      return booking.autoRenew;
    },
    { refreshPage: true },
  );
}

const cancelSchema = z.object({
  bookingId: id,
  idempotencyKey: z.uuid(),
  reasonCategory: z.enum(CANCELLATION_REASONS),
  details: z.string().trim().min(10).max(2000),
});

/** POST /bookings/:id/cancel-request. Unpaid bookings end at once; others are reviewed. */
export async function cancelBookingAction(
  input: unknown,
): Promise<ActionResult<{ status: string }>> {
  return runAction(
    cancelSchema,
    input,
    async ({ bookingId, idempotencyKey, ...body }) => {
      const cancellation = await requestCancellation(bookingId, body, idempotencyKey);
      return { status: cancellation.status };
    },
    { refreshPage: true },
  );
}

export async function withdrawCancellationAction(
  cancellationId: string,
): Promise<ActionResult<null>> {
  return runAction(
    id,
    cancellationId,
    async (value) => {
      await withdrawCancellation(value);
      return null;
    },
    { refreshPage: true },
  );
}

const reviewSchema = z.object({
  bookingId: id,
  rating: z.int().min(1).max(5),
  dimensions: z.object({
    teachingQuality: z.int().min(1).max(5),
    quranKnowledge: z.int().min(1).max(5),
    communication: z.int().min(1).max(5),
    punctuality: z.int().min(1).max(5),
    professionalism: z.int().min(1).max(5),
  }),
  comment: z.string().trim().max(2000),
  existing: z.boolean(),
});

/** Writes or edits the learner's one review of a booking (PRD §16). */
export async function reviewAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    reviewSchema,
    input,
    async ({ bookingId, rating, dimensions, comment, existing }) => {
      if (existing)
        await updateReview(bookingId, { rating, ...dimensions, comment: comment || null });
      else
        await createReview(bookingId, { rating, ...dimensions, ...(comment ? { comment } : {}) });
      return null;
    },
    { refreshPage: true },
  );
}
