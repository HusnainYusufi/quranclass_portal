'use server';

import { z } from 'zod';
import { hifzResultsSchema, hifzScheduleSchema, reasonSchema } from '@/components/lms/schemas';
import type { ActionResult } from '@/lib/api/errors';
import {
  cancelHifzExam,
  recordHifzResults,
  scheduleHifzExam,
  setEditionStatus,
} from '@/lib/api/lms';
import type { HifzExam, MushafEdition } from '@/lib/api/lms-shared';
import { runAction } from '@/lib/api/run-action';

const refresh = { refreshPage: true } as const;

/** POST /admin/hifz-exams: schedule a Hifz exam with a qualified examiner (PRD §15). */
export async function scheduleHifzExamAction(input: unknown): Promise<ActionResult<HifzExam>> {
  return runAction(hifzScheduleSchema, input, (body) => scheduleHifzExam(body), refresh);
}

/** POST /hifz-exams/:id/results: the examiner records per-Juz results; the exam passes or fails. */
export async function recordHifzResultsAction(input: unknown): Promise<ActionResult<HifzExam>> {
  return runAction(
    hifzResultsSchema,
    input,
    ({ examId, ...body }) => recordHifzResults(examId, body),
    refresh,
  );
}

export async function cancelHifzExamAction(input: unknown): Promise<ActionResult<HifzExam>> {
  return runAction(
    z.object({ examId: z.uuid(), reason: reasonSchema }),
    input,
    ({ examId, reason }) => cancelHifzExam(examId, reason),
    refresh,
  );
}

/** Verify a licensed Mushaf edition for learners, or withdraw it. */
export async function setEditionStatusAction(input: unknown): Promise<ActionResult<MushafEdition>> {
  return runAction(
    z.object({
      editionId: z.uuid(),
      action: z.enum(['verify', 'withdraw']),
      notes: z.string().trim().max(2000).nullable(),
    }),
    input,
    ({ editionId, action, notes }) => setEditionStatus(editionId, action, notes),
    refresh,
  );
}
