'use server';

import { z } from 'zod';
import {
  createBookingRequest,
  getFreeSlots,
  getQuote,
  type BookingRequestView,
  type FreeSlots,
  type QuoteView,
} from '@/lib/api/bookings';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { previewNewAgreement, type AgreementPreview } from '@/lib/api/scheduling';
import { LEARNER_LEVELS, SPECIALIZATIONS } from '@/lib/api/types';

const coupon = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,40}$/);

const quoteSchema = z.object({
  teacherId: z.uuid(),
  packageId: z.uuid(),
  studentId: z.uuid().optional(),
  couponCode: coupon.optional(),
});

/** GET /bookings/quote: the exact price, with a coupon preview that never fails the call. */
export async function quoteAction(input: unknown): Promise<ActionResult<QuoteView>> {
  return runAction(quoteSchema, input, getQuote);
}

const instant = z.iso.datetime({ offset: true });

const slotsSchema = z.object({
  teacherId: z.uuid(),
  duration: z.int().min(10).max(180),
  from: instant.optional(),
  to: instant.optional(),
});

/** Free start times of the Ustad; the API applies the minimum lead time itself. */
export async function freeSlotsAction(input: unknown): Promise<ActionResult<FreeSlots>> {
  return runAction(slotsSchema, input, ({ teacherId, ...query }) => getFreeSlots(teacherId, query));
}

const createSchema = z.object({
  idempotencyKey: z.uuid(),
  teacherId: z.uuid(),
  packageId: z.uuid(),
  studentId: z.uuid().optional(),
  specialization: z.enum(SPECIALIZATIONS),
  level: z.enum(LEARNER_LEVELS).optional(),
  timezone: z.string().min(1).max(64),
  startDate: z.iso.date().optional(),
  weeklySlots: z
    .array(z.object({ weekday: z.int().min(1).max(7), startMinute: z.int().min(0).max(1439) }))
    .max(7)
    .optional(),
  sessionStarts: z.array(instant).max(60).optional(),
  couponCode: coupon.optional(),
  message: z.string().trim().max(1000).optional(),
});

/** POST /bookings. The key makes a double-click or a retry send one request. */
export async function createBookingAction(
  input: unknown,
): Promise<ActionResult<Pick<BookingRequestView, 'id'>>> {
  return runAction(createSchema, input, async ({ idempotencyKey, ...body }) => {
    const request = await createBookingRequest(body, idempotencyKey);
    return { id: request.id };
  });
}

/** POST /bookings/agreement-preview: the agreement this request would lead to. Nothing is sent. */
export async function previewAgreementAction(
  input: unknown,
): Promise<ActionResult<AgreementPreview>> {
  return runAction(createSchema.omit({ idempotencyKey: true }), input, previewNewAgreement);
}
