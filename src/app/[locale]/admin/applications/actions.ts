'use server';

import { z } from 'zod';
import {
  approveTeacher,
  cancelInterview,
  documentDownloadUrl,
  recordCheck,
  rejectApplication,
  requestDocuments,
  revealCnic,
  reviewDocument,
  scheduleInterview,
  startReview,
  submitAssessment,
} from '@/lib/api/admin';
import { markInterviewNoShow } from '@/lib/api/admin-ustads';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  CRITERIA,
  INTERVIEW_MODES,
  RECOMMENDATIONS,
  TEACHER_RANKS,
  VERIFICATION_RESULTS,
  VERIFICATION_TYPES,
  type AdminApplication,
  type AdminTeacher,
  type Interview,
} from '@/lib/api/types';

const id = z.uuid();
const reason = z.string().trim().min(3).max(1000);
const refreshPage = { refreshPage: true };

export async function startReviewAction(input: unknown): Promise<ActionResult<AdminApplication>> {
  return runAction(z.object({ id }), input, ({ id }) => startReview(id), refreshPage);
}

export async function requestDocumentsAction(
  input: unknown,
): Promise<ActionResult<AdminApplication>> {
  return runAction(
    z.object({ id, note: reason }),
    input,
    ({ id, note }) => requestDocuments(id, note),
    refreshPage,
  );
}

export async function rejectApplicationAction(
  input: unknown,
): Promise<ActionResult<AdminApplication>> {
  return runAction(
    z.object({ id, reason }),
    input,
    ({ id, reason }) => rejectApplication(id, reason),
    refreshPage,
  );
}

const checkSchema = z.object({
  id,
  type: z.enum(VERIFICATION_TYPES),
  result: z.enum(VERIFICATION_RESULTS),
  notes: z.string().trim().max(2000).optional(),
});

export async function recordCheckAction(input: unknown): Promise<ActionResult<AdminApplication>> {
  return runAction(
    checkSchema,
    input,
    ({ id, type, result, notes }) => recordCheck(id, type, { result, ...(notes ? { notes } : {}) }),
    refreshPage,
  );
}

const documentReviewSchema = z.object({
  id,
  documentId: z.uuid(),
  status: z.enum(['ACCEPTED', 'REJECTED']),
  note: z.string().trim().max(1000).optional(),
});

export async function reviewDocumentAction(
  input: unknown,
): Promise<ActionResult<AdminApplication>> {
  return runAction(
    documentReviewSchema,
    input,
    ({ id, documentId, status, note }) =>
      reviewDocument(id, documentId, { status, ...(note ? { note } : {}) }),
    refreshPage,
  );
}

/** A five-minute download link; the API records who opened which document. */
export async function documentUrlAction(input: unknown): Promise<ActionResult<{ url: string }>> {
  return runAction(z.object({ id, documentId: z.uuid() }), input, async ({ id, documentId }) => {
    const { url } = await documentDownloadUrl(id, documentId);
    return { url };
  });
}

/** The full CNIC number; the API records every reveal. */
export async function revealCnicAction(input: unknown): Promise<ActionResult<{ cnic: string }>> {
  return runAction(z.object({ id }), input, ({ id }) => revealCnic(id));
}

const scheduleSchema = z
  .object({
    applicationId: id,
    interviewerId: z.uuid(),
    scheduledAt: z.iso.datetime({ offset: true }),
    durationMinutes: z.number().int().min(10).max(240),
    mode: z.enum(INTERVIEW_MODES),
    meetingUrl: z.url({ protocol: /^https$/ }).optional(),
    location: z.string().trim().min(3).max(300).optional(),
  })
  .refine((body) => body.mode !== 'EXTERNAL_LINK' || body.meetingUrl !== undefined)
  .refine((body) => body.mode !== 'IN_PERSON' || body.location !== undefined);

export async function scheduleInterviewAction(input: unknown): Promise<ActionResult<Interview>> {
  return runAction(scheduleSchema, input, scheduleInterview, refreshPage);
}

/** POST /admin/interviews/:id/no-show: the applicant did not come (after the start only). */
export async function markNoShowAction(input: unknown): Promise<ActionResult<Interview>> {
  return runAction(
    z.object({ id, note: z.string().trim().max(1000).optional() }),
    input,
    ({ id, note }) => markInterviewNoShow(id, note || undefined),
    refreshPage,
  );
}

export async function cancelInterviewAction(input: unknown): Promise<ActionResult<Interview>> {
  return runAction(
    z.object({ id, reason }),
    input,
    ({ id, reason }) => cancelInterview(id, reason),
    refreshPage,
  );
}

const score = z.number().int().min(0).max(100);
const assessmentSchema = z
  .object({
    id,
    ...(Object.fromEntries(CRITERIA.map((criterion) => [criterion, score])) as Record<
      (typeof CRITERIA)[number],
      typeof score
    >),
    safeguardingPassed: z.boolean(),
    criticalFailure: z.boolean(),
    criticalFailureNote: z.string().trim().min(3).max(2000).optional(),
    recommendation: z.enum(RECOMMENDATIONS),
    notes: z.string().trim().max(4000).optional(),
  })
  .refine((body) => !body.criticalFailure || body.criticalFailureNote !== undefined);

export async function submitAssessmentAction(input: unknown): Promise<ActionResult<Interview>> {
  return runAction(
    assessmentSchema,
    input,
    ({ id, ...assessment }) => submitAssessment(id, assessment),
    refreshPage,
  );
}

const minor = z.number().int().min(0).max(100_000_000).nullable();
const approveSchema = z
  .object({
    teacherId: id,
    rank: z.enum(TEACHER_RANKS).optional(),
    rankOverrideReason: reason.optional(),
    hourlyRateMinor: minor,
    monthlyRateMinor: minor,
    offersTrial: z.boolean(),
  })
  .refine((body) => body.hourlyRateMinor !== null || body.monthlyRateMinor !== null);

/** POST /admin/teachers/:id/approve; a 409 lists what blocks approval. */
export async function approveTeacherAction(input: unknown): Promise<ActionResult<AdminTeacher>> {
  return runAction(
    approveSchema,
    input,
    ({ teacherId, ...body }) => approveTeacher(teacherId, body),
    refreshPage,
  );
}
