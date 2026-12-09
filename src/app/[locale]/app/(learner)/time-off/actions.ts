'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  addLearnerTimeOff,
  removeLearnerTimeOff,
  type SessionConflict,
} from '@/lib/api/scheduling';

const id = z.uuid();

const addSchema = z
  .object({
    studentId: id,
    idempotencyKey: z.uuid(),
    startsOn: z.iso.date(),
    endsOn: z.iso.date(),
    timezone: z.string().min(1).max(64),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((body) => body.startsOn <= body.endsOn);

/** POST /students/:id/time-off. Returns the booked classes inside the days off. */
export async function addTimeOffAction(
  input: unknown,
): Promise<ActionResult<{ conflicts: SessionConflict[] }>> {
  return runAction(
    addSchema,
    input,
    async ({ studentId, idempotencyKey, ...body }) => {
      const result = await addLearnerTimeOff(studentId, body, idempotencyKey);
      return { conflicts: result.conflicts };
    },
    { refreshPage: true },
  );
}

export async function removeTimeOffAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    z.object({ studentId: id, timeOffId: id }),
    input,
    async ({ studentId, timeOffId }) => {
      await removeLearnerTimeOff(studentId, timeOffId);
      return null;
    },
    { refreshPage: true },
  );
}
