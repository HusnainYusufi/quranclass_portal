'use server';

import { z } from 'zod';
import { changeTeacherStatus } from '@/lib/api/admin';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import type { AdminTeacher } from '@/lib/api/types';

const schema = z.discriminatedUnion('action', [
  z.object({ teacherId: z.uuid(), action: z.literal('reinstate') }),
  z.object({
    teacherId: z.uuid(),
    action: z.enum(['suspend', 'deactivate']),
    reason: z.string().trim().min(3).max(1000),
  }),
]);

/** POST /admin/teachers/:id/{suspend|reinstate|deactivate} (PRD §17). */
export async function changeTeacherStatusAction(
  input: unknown,
): Promise<ActionResult<AdminTeacher>> {
  return runAction(
    schema,
    input,
    (body) =>
      changeTeacherStatus(
        body.teacherId,
        body.action,
        body.action === 'reinstate' ? undefined : body.reason,
      ),
    { refreshPage: true },
  );
}
