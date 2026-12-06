'use server';

import { z } from 'zod';
import {
  createJoinToken,
  reportClass,
  saveAssessmentDraft,
  sendQuality,
  setClassLesson,
  type Assessment,
  type ClassLesson,
  type JoinToken,
  type TicketRef,
  LESSON_TYPES,
} from '@/lib/api/classes';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { assessmentFieldsSchema } from '@/components/classroom/schemas';

const sessionId = z.uuid();

/** POST /classes/:id/join-token. Refused codes (class-too-early…) carry opensAt/closesAt. */
export async function joinTokenAction(input: unknown): Promise<ActionResult<JoinToken>> {
  return runAction(z.object({ sessionId }), input, ({ sessionId: id }) => createJoinToken(id));
}

const sampleSchema = z.object({
  sampledAt: z.iso.datetime(),
  rttMs: z.int().min(0).max(60_000).optional(),
  jitterMs: z.int().min(0).max(60_000).optional(),
  packetLossBp: z.int().min(0).max(10_000).optional(),
  audioBitrateKbps: z.int().min(0).max(100_000).optional(),
  videoBitrateKbps: z.int().min(0).max(100_000).optional(),
  quality: z.enum(['excellent', 'good', 'poor', 'lost']).optional(),
  audioOnly: z.boolean(),
});

/** POST /classes/:id/quality: the classroom sends its 10-second samples about once a minute. */
export async function sendQualityAction(
  input: unknown,
): Promise<ActionResult<{ accepted: number }>> {
  return runAction(
    z.object({ sessionId, samples: z.array(sampleSchema).min(1).max(30) }),
    input,
    ({ sessionId: id, samples }) => sendQuality(id, samples),
  );
}

const ayah = z.int().min(1).max(286);
const lessonSchema = z.object({
  sessionId,
  lessonType: z.enum(LESSON_TYPES),
  juz: z.int().min(1).max(30).nullable().optional(),
  surahNumber: z.int().min(1).max(114).nullable().optional(),
  fromAyah: ayah.nullable().optional(),
  toAyah: ayah.nullable().optional(),
  page: z.int().min(1).max(604).nullable().optional(),
  previousRevision: z.string().trim().max(500).nullable().optional(),
  instructions: z.string().trim().max(2000).nullable().optional(),
});

/** PUT /classes/:id/lesson: what both participants see in the reader. Callers refresh. */
export async function setLessonAction(input: unknown): Promise<ActionResult<ClassLesson>> {
  return runAction(lessonSchema, input, ({ sessionId: id, ...lesson }) =>
    setClassLesson(id, lesson),
  );
}

/** PUT /classes/:id/assessment: the in-class tally and later edits are kept as a draft. */
export async function saveAssessmentDraftAction(input: unknown): Promise<ActionResult<Assessment>> {
  return runAction(
    assessmentFieldsSchema.extend({ sessionId }),
    input,
    ({ sessionId: id, ...fields }) => saveAssessmentDraft(id, fields),
  );
}

/** POST /classes/:id/report: opens a support ticket about this class. */
export async function reportClassAction(input: unknown): Promise<ActionResult<TicketRef>> {
  return runAction(
    z.object({
      sessionId,
      category: z.enum([
        'CHILD_SAFETY',
        'TEACHER_COMPLAINT',
        'STUDENT_COMPLAINT',
        'TECHNICAL',
        'GENERAL',
      ]),
      details: z.string().trim().min(10).max(4000),
    }),
    input,
    ({ sessionId: id, ...body }) => reportClass(id, body),
  );
}
