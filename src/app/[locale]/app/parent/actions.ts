'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { addChild } from '@/lib/api/me';
import { toActionError, type ActionResult } from '@/lib/api/errors';
import {
  GENDERS,
  LEARNER_LEVELS,
  SPECIALIZATIONS,
  type Child,
  type NewChildRequest,
} from '@/lib/api/types';

const childSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  dateOfBirth: z.iso.date(),
  gender: z.enum(GENDERS),
  learningObjective: z.enum(SPECIALIZATIONS),
  currentLevel: z.enum(LEARNER_LEVELS),
  acceptMonitoring: z.literal(true),
}) satisfies z.ZodType<NewChildRequest>;

/** POST /me/children, then refreshes the page so the list shows the child. */
export async function addChildAction(input: unknown): Promise<ActionResult<Child>> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: { code: 'validation-failed' } };
  try {
    const child = await addChild(parsed.data);
    refresh();
    return { ok: true, data: child };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
