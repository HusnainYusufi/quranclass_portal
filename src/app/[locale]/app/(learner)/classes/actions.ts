'use server';

import { z } from 'zod';
import {
  answerReschedule,
  proposeReschedule,
  REPORT_CATEGORIES,
  reportClass,
} from '@/lib/api/bookings';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const proposeSchema = z.object({
  sessionId: z.uuid(),
  proposedStartsAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(1).max(500).optional(),
});

/** POST /classes/:id/reschedules: either side proposes a new time; the other answers. */
export async function proposeRescheduleAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    proposeSchema,
    input,
    async ({ sessionId, ...body }) => {
      await proposeReschedule(sessionId, body);
      return null;
    },
    { refreshPage: true },
  );
}

const answerSchema = z.object({
  id: z.uuid(),
  answer: z.enum(['accept', 'decline', 'cancel']),
});

/** POST /reschedule-requests/:id/accept|decline|cancel. Bound per request and answer. */
export async function answerRescheduleAction(
  id: string,
  answer: 'accept' | 'decline' | 'cancel',
): Promise<ActionResult<null>> {
  return runAction(
    answerSchema,
    { id, answer },
    async (value) => {
      await answerReschedule(value.id, value.answer);
      return null;
    },
    { refreshPage: true },
  );
}

const reportSchema = z.object({
  sessionId: z.uuid(),
  category: z.enum(REPORT_CATEGORIES),
  details: z.string().trim().min(10).max(4000),
});

/** POST /classes/:id/report: opens a support ticket tied to the class. */
export async function reportClassAction(
  input: unknown,
): Promise<ActionResult<{ ticketId: string; number: string }>> {
  return runAction(reportSchema, input, ({ sessionId, ...body }) => reportClass(sessionId, body));
}
