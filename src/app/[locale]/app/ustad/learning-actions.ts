'use server';

import { z } from 'zod';
import { assessmentFieldsSchema } from '@/components/classroom/schemas';
import {
  certificateRequestSchema,
  homeworkSchema,
  homeworkUpdateSchema,
  lessonFieldsSchema,
  placementSchema,
  reasonSchema,
  revisionTrackSchema,
  revisionTrackUpdateSchema,
} from '@/components/lms/schemas';
import {
  correctAssessment,
  getClassLesson,
  setClassLesson,
  type Assessment,
  type Assignment,
  type ClassLesson,
} from '@/lib/api/classes';
import type { ActionResult } from '@/lib/api/errors';
import {
  cancelHomework,
  createHomework,
  createPlacement,
  createRevisionTrack,
  getPublishedCurriculum,
  listPublishedCurricula,
  requestCertificate,
  updateHomework,
  updateRevisionTrack,
  type PlacementInput,
} from '@/lib/api/lms';
import type {
  CurriculumOption,
  CurriculumWithLessons,
  Placement,
  RevisionTrack,
} from '@/lib/api/lms-shared';
import type { CertificateView } from '@/lib/api/progress';
import { runAction } from '@/lib/api/run-action';

const id = z.uuid();
const refresh = { refreshPage: true } as const;

// ── Lessons and curricula ───────────────────────────────────────────────────

/** PUT /classes/:id/lesson with the program lesson, Qaida and Tajweed detail. */
export async function setClassLessonAction(input: unknown): Promise<ActionResult<ClassLesson>> {
  return runAction(
    lessonFieldsSchema.extend({ sessionId: id }),
    input,
    ({ sessionId, ...lesson }) => setClassLesson(sessionId, lesson),
  );
}

/** The class's lesson range, for the in-class mistake tally. */
export async function classLessonAction(input: unknown): Promise<ActionResult<ClassLesson>> {
  return runAction(z.object({ sessionId: id }), input, ({ sessionId }) =>
    getClassLesson(sessionId),
  );
}

export async function listCurriculaAction(): Promise<ActionResult<CurriculumOption[]>> {
  return runAction(z.object({}), {}, () => listPublishedCurricula());
}

export async function getCurriculumAction(
  input: unknown,
): Promise<ActionResult<CurriculumWithLessons>> {
  return runAction(z.object({ curriculumId: id }), input, ({ curriculumId }) =>
    getPublishedCurriculum(curriculumId),
  );
}

// ── Assessment corrections ──────────────────────────────────────────────────

/** PATCH /classes/:id/assessment: an audited correction with a reason (PRD §14). */
export async function correctAssessmentAction(input: unknown): Promise<ActionResult<Assessment>> {
  return runAction(
    assessmentFieldsSchema.extend({ sessionId: id, reason: reasonSchema }),
    input,
    ({ sessionId, ...fields }) => correctAssessment(sessionId, fields),
    refresh,
  );
}

// ── Standalone homework ─────────────────────────────────────────────────────

export async function createHomeworkAction(input: unknown): Promise<ActionResult<Assignment>> {
  return runAction(
    homeworkSchema,
    input,
    ({ studentId, ...body }) => createHomework(studentId, body),
    refresh,
  );
}

export async function updateHomeworkAction(input: unknown): Promise<ActionResult<Assignment>> {
  return runAction(
    homeworkUpdateSchema,
    input,
    ({ assignmentId, ...body }) => updateHomework(assignmentId, body),
    refresh,
  );
}

export async function cancelHomeworkAction(input: unknown): Promise<ActionResult<Assignment>> {
  return runAction(
    z.object({ assignmentId: id }),
    input,
    ({ assignmentId }) => cancelHomework(assignmentId),
    refresh,
  );
}

// ── Revision schedule ───────────────────────────────────────────────────────

export async function createRevisionTrackAction(
  input: unknown,
): Promise<ActionResult<RevisionTrack>> {
  return runAction(
    revisionTrackSchema,
    input,
    ({ studentId, ...body }) => createRevisionTrack(studentId, body),
    refresh,
  );
}

export async function updateRevisionTrackAction(
  input: unknown,
): Promise<ActionResult<RevisionTrack>> {
  return runAction(
    revisionTrackUpdateSchema,
    input,
    ({ trackId, ...body }) => updateRevisionTrack(trackId, body),
    refresh,
  );
}

// ── Placement and certificates ──────────────────────────────────────────────

export async function createPlacementAction(input: unknown): Promise<ActionResult<Placement>> {
  return runAction(
    placementSchema,
    input,
    ({ studentId, ...body }) => createPlacement(studentId, body as PlacementInput),
    refresh,
  );
}

/** POST /certificates: the Ustad (or staff) asks the academic team to issue one (AC-38). */
export async function requestCertificateAction(
  input: unknown,
): Promise<ActionResult<CertificateView>> {
  return runAction(
    certificateRequestSchema,
    input,
    (body) => requestCertificate(body as Parameters<typeof requestCertificate>[0]),
    refresh,
  );
}
