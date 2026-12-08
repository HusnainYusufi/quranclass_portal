'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { createInterviewJoinToken } from '@/lib/api/ustad-lifecycle';
import type { InterviewJoinToken } from '@/lib/api/ustad-lifecycle-shared';

/** POST /interviews/:id/join-token: refused outside the room's open window. */
export async function joinInterviewAction(
  input: unknown,
): Promise<ActionResult<InterviewJoinToken>> {
  return runAction(z.object({ id: z.uuid() }), input, ({ id }) => createInterviewJoinToken(id));
}
