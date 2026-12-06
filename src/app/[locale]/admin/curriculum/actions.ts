'use server';

import { z } from 'zod';
import {
  addLesson,
  createCurriculum,
  LESSON_TYPES,
  removeLesson,
  reorderLessons,
  setSupervisorNotes,
  transitionCurriculum,
  updateCurriculum,
  updateLesson,
} from '@/lib/api/admin-learning';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { LEARNER_LEVELS, SPECIALIZATIONS } from '@/lib/api/types';

const optional = (max: number) => z.string().trim().max(max).nullable();

/** Creates a curriculum (as a draft) or edits a draft's details. */
export async function saveCurriculumAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    z.object({
      id: z.uuid().optional(),
      specialization: z.enum(SPECIALIZATIONS),
      level: z.enum(LEARNER_LEVELS),
      title: z.string().trim().min(1).max(160),
      titleUr: optional(160),
      description: optional(4000),
    }),
    input,
    async ({ id, ...body }) => {
      const clean = {
        ...body,
        titleUr: body.titleUr || null,
        description: body.description || null,
      };
      const curriculum = id ? await updateCurriculum(id, clean) : await createCurriculum(clean);
      return { id: curriculum.id };
    },
    { refreshPage: true },
  );
}

export async function transitionCurriculumAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      id: z.uuid(),
      action: z.enum(['submit', 'archive', 'restore', 'approve', 'request-changes']),
      note: z.string().trim().max(2000).optional(),
    }),
    input,
    async ({ id, action, note }) => {
      await transitionCurriculum(id, action, note);
      return undefined;
    },
    { refreshPage: true },
  );
}

const ayah = z.int().min(1).max(286).nullable();

/** Adds a lesson or replaces an existing one's fields. A surah range is all three values or none. */
export async function saveLessonAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z
      .object({
        curriculumId: z.uuid(),
        lessonId: z.uuid().optional(),
        title: z.string().trim().min(1).max(160),
        titleUr: optional(160),
        objectives: optional(2000),
        content: optional(20_000),
        lessonType: z.enum(LESSON_TYPES),
        surahNumber: z.int().min(1).max(114).nullable(),
        fromAyah: ayah,
        toAyah: ayah,
      })
      .refine(
        (body) =>
          [body.surahNumber, body.fromAyah, body.toAyah].every((value) => value === null) ||
          [body.surahNumber, body.fromAyah, body.toAyah].every((value) => value !== null),
      ),
    input,
    async ({ curriculumId, lessonId, ...body }) => {
      const clean = {
        ...body,
        titleUr: body.titleUr || null,
        objectives: body.objectives || null,
        content: body.content || null,
      };
      if (lessonId) await updateLesson(curriculumId, lessonId, clean);
      else await addLesson(curriculumId, clean);
      return undefined;
    },
    { refreshPage: true },
  );
}

export async function removeLessonAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ curriculumId: z.uuid(), lessonId: z.uuid() }),
    input,
    async ({ curriculumId, lessonId }) => {
      await removeLesson(curriculumId, lessonId);
      return undefined;
    },
    { refreshPage: true },
  );
}

export async function reorderLessonsAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ curriculumId: z.uuid(), lessonIds: z.array(z.uuid()).min(1).max(500) }),
    input,
    async ({ curriculumId, lessonIds }) => {
      await reorderLessons(curriculumId, lessonIds);
      return undefined;
    },
    { refreshPage: true },
  );
}

/** Staff-only notes on a submitted assessment; the family and the Ustad never see them. */
export async function supervisorNotesAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ sessionId: z.uuid(), notes: z.string().trim().max(4000) }),
    input,
    async ({ sessionId, notes }) => {
      await setSupervisorNotes(sessionId, notes || null);
      return undefined;
    },
    { refreshPage: true },
  );
}
