'use server';

import { z } from 'zod';
import { changeTeacherStatus } from '@/lib/api/admin';
import {
  approveChangeRequest,
  approveRateProposal,
  changeFileUrl,
  rejectChangeRequest,
  rejectRateProposal,
  rerankTeacher,
  safeguardingSuspend,
} from '@/lib/api/admin-ustads';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { TEACHER_RANKS, type AdminTeacher } from '@/lib/api/types';
import {
  RERANK_SOURCES,
  type AdminChangeRequest,
  type AdminRateProposal,
} from '@/lib/api/ustad-lifecycle-shared';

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
    { refreshPage: true, tags: ['teachers'] },
  );
}

const id = z.uuid();
const reason = z.string().trim().min(3).max(1000);
const note = z.string().trim().max(1000).optional();

/** POST /admin/teachers/:id/safeguarding-suspend (PRD §20): immediate, audited. */
export async function safeguardingSuspendAction(
  input: unknown,
): Promise<ActionResult<AdminTeacher>> {
  return runAction(
    z.object({ teacherId: id, reason }),
    input,
    ({ teacherId, reason }) => safeguardingSuspend(teacherId, reason),
    { refreshPage: true, tags: ['teachers'] },
  );
}

/** POST /admin/teachers/:id/rank (PRD §6: rank follows ongoing quality review). */
export async function rerankAction(input: unknown): Promise<ActionResult<AdminTeacher>> {
  return runAction(
    z.object({
      teacherId: id,
      rank: z.enum(TEACHER_RANKS),
      source: z.enum(RERANK_SOURCES),
      reason,
      score: z.number().min(0).max(100).optional(),
    }),
    input,
    ({ teacherId, ...body }) => rerankTeacher(teacherId, body),
    { refreshPage: true, tags: ['teachers'] },
  );
}

export async function approveRateProposalAction(
  input: unknown,
): Promise<ActionResult<AdminRateProposal>> {
  return runAction(
    z.object({ id, note }),
    input,
    ({ id, note }) => approveRateProposal(id, note || undefined),
    { refreshPage: true, tags: ['teachers'] },
  );
}

export async function rejectRateProposalAction(
  input: unknown,
): Promise<ActionResult<AdminRateProposal>> {
  return runAction(
    z.object({ id, reason }),
    input,
    ({ id, reason }) => rejectRateProposal(id, reason),
    { refreshPage: true, tags: ['teachers'] },
  );
}

export async function approveChangeRequestAction(
  input: unknown,
): Promise<ActionResult<AdminChangeRequest>> {
  return runAction(
    z.object({ id, note }),
    input,
    ({ id, note }) => approveChangeRequest(id, note || undefined),
    { refreshPage: true, tags: ['teachers'] },
  );
}

export async function rejectChangeRequestAction(
  input: unknown,
): Promise<ActionResult<AdminChangeRequest>> {
  return runAction(
    z.object({ id, reason }),
    input,
    ({ id, reason }) => rejectChangeRequest(id, reason),
    { refreshPage: true, tags: ['teachers'] },
  );
}

/** A short-lived link to one file of a change request; each opening is audited. */
export async function openChangeFileAction(input: unknown): Promise<ActionResult<{ url: string }>> {
  return runAction(z.object({ id, fileId: id }), input, async ({ id, fileId }) => {
    const { url } = await changeFileUrl(id, fileId);
    return { url };
  });
}
