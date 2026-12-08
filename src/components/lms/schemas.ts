import { z } from 'zod';
import { LESSON_TYPE_VALUES } from '@/components/classroom/schemas';
import {
  ANNOUNCEMENT_AUDIENCES,
  CERTIFICATE_KINDS,
  HIFZ_EXAM_KINDS,
  LEARNER_LEVELS,
  QAIDA_MAX_LESSON,
  QAIDA_MAX_PAGE,
  REVISION_CYCLES,
  REVISION_SCOPES,
  SPECIALIZATIONS,
  TAJWEED_TOPICS,
} from '@/lib/api/lms-shared';

/**
 * Input schemas for the lesson, revision, placement, Hifz exam, certificate,
 * reader and announcement Server Actions. Kept out of the 'use server' files,
 * which may export async functions only. They mirror the API's contracts.
 */

const ayah = z.int().min(1).max(286);
const surah = z.int().min(1).max(114);
const isoDate = z.iso.date();
const text = (max: number) => z.string().trim().max(max).nullable().optional();

export const skillFieldsSchema = z.object({
  qaidaLesson: z.int().min(1).max(QAIDA_MAX_LESSON).nullable().optional(),
  qaidaPage: z.int().min(1).max(QAIDA_MAX_PAGE).nullable().optional(),
  tajweedTopic: z.enum(TAJWEED_TOPICS).nullable().optional(),
});

/** The fields of a lesson or homework assignment (PUT /classes/:id/lesson, POST assignments). */
export const lessonFieldsSchema = z
  .object({
    lessonType: z.enum(LESSON_TYPE_VALUES),
    lessonId: z.uuid().nullable().optional(),
    curriculumId: z.uuid().nullable().optional(),
    juz: z.int().min(1).max(30).nullable().optional(),
    surahNumber: surah.nullable().optional(),
    fromAyah: ayah.nullable().optional(),
    toAyah: ayah.nullable().optional(),
    page: z.int().min(1).max(604).nullable().optional(),
    previousRevision: text(500),
    instructions: text(2000),
  })
  .extend(skillFieldsSchema.shape);

export const homeworkSchema = lessonFieldsSchema.extend({
  studentId: z.uuid(),
  assignedFor: isoDate,
});

export const homeworkUpdateSchema = lessonFieldsSchema.partial().extend({
  assignmentId: z.uuid(),
  assignedFor: isoDate.optional(),
});

export const revisionTrackSchema = z
  .object({
    studentId: z.uuid(),
    scope: z.enum(REVISION_SCOPES),
    reference: z.int().min(1).max(114),
    cycle: z.enum(REVISION_CYCLES),
    intervalDays: z.int().min(1).max(365).optional(),
    nextDueOn: isoDate.optional(),
  })
  .refine((body) => body.scope === 'SURAH' || body.reference <= 30);

export const revisionTrackUpdateSchema = z.object({
  trackId: z.uuid(),
  intervalDays: z.int().min(1).max(365).optional(),
  nextDueOn: isoDate.optional(),
  active: z.boolean().optional(),
});

export const placementSchema = z.object({
  studentId: z.uuid(),
  specialization: z.enum(SPECIALIZATIONS as [string, ...string[]]),
  level: z.enum(LEARNER_LEVELS as [string, ...string[]]),
  sessionId: z.uuid().nullable().optional(),
  startingPoint: text(200),
  qaidaLesson: z.int().min(1).max(QAIDA_MAX_LESSON).nullable().optional(),
  surahNumber: surah.nullable().optional(),
  fromAyah: ayah.nullable().optional(),
  recommendedCurriculumId: z.uuid().nullable().optional(),
  notes: text(2000),
});

export const certificateRequestSchema = z.object({
  studentId: z.uuid(),
  kind: z.enum(CERTIFICATE_KINDS as [string, ...string[]]),
  title: z.string().trim().min(3).max(160),
  hifzExamId: z.uuid().nullable().optional(),
});

export const hifzScheduleSchema = z.object({
  studentId: z.uuid(),
  kind: z.enum(HIFZ_EXAM_KINDS),
  juz: z.array(z.int().min(1).max(30)).min(1).max(30).optional(),
  scheduledFor: z.iso.datetime({ offset: true }),
  examinerId: z.uuid(),
  notes: text(2000),
});

export const hifzResultsSchema = z.object({
  examId: z.uuid(),
  results: z
    .array(
      z.object({
        juz: z.int().min(1).max(30),
        score: z.int().min(0).max(100),
        mistakes: z.int().min(0).max(1000),
        passed: z.boolean(),
        note: text(500),
      }),
    )
    .min(1)
    .max(30),
  notes: text(4000),
});

export const bookmarkSchema = z.object({
  studentId: z.uuid(),
  surahNumber: surah,
  ayahNumber: ayah,
  label: text(120),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  titleUr: z.string().trim().max(160).nullable().optional(),
  body: z.string().trim().min(3).max(4000),
  bodyUr: z.string().trim().max(4000).nullable().optional(),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES),
  locale: z.enum(['en', 'ur']).nullable().optional(),
  pinned: z.boolean(),
  startsAt: z.iso.datetime({ offset: true }).nullable().optional(),
  endsAt: z.iso.datetime({ offset: true }).nullable().optional(),
});

export const reasonSchema = z.string().trim().min(3).max(1000);
