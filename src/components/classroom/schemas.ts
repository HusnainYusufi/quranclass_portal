import { z } from 'zod';

/**
 * Input schemas shared by the classroom and workspace Server Actions. Kept out
 * of the 'use server' files, which may export async functions only. Enum
 * values repeat the API's (`src/modules/learning/learning.contracts.ts`).
 */

export const LESSON_TYPE_VALUES = [
  'SABAQ',
  'SABQI',
  'MANZIL',
  'QAIDA_LESSON',
  'NAZRA',
  'TAJWEED',
  'REVISION',
] as const;

export const ASSESSMENT_RESULT_VALUES = [
  'PASSED',
  'REPEAT_PARTIAL',
  'REPEAT_COMPLETE',
  'ADDITIONAL_ASSESSMENT',
] as const;

const ayah = z.int().min(1).max(286);
const counter = z.int().min(0).max(500);
const rating = z.int().min(1).max(5).nullable().optional();

export const MISTAKE_KIND_VALUES = ['RECITATION', 'TAJWEED', 'HESITATION', 'PROMPT'] as const;

/** One ayah-level mistake (PRD §14). A save with `mistakes` replaces the whole list. */
export const mistakeSchema = z.object({
  surahNumber: z.int().min(1).max(114),
  ayahNumber: ayah,
  kind: z.enum(MISTAKE_KIND_VALUES),
  note: z.string().trim().max(500).nullable().optional(),
});

export const assessmentFieldsSchema = z.object({
  recitationMistakes: counter.optional(),
  hesitations: counter.optional(),
  tajweedMistakes: counter.optional(),
  teacherPrompts: counter.optional(),
  fluency: rating,
  pronunciation: rating,
  memorizationAccuracy: rating,
  preparation: rating,
  lessonType: z.enum(LESSON_TYPE_VALUES).nullable().optional(),
  completedSurah: z.int().min(1).max(114).nullable().optional(),
  completedFromAyah: ayah.nullable().optional(),
  completedToAyah: ayah.nullable().optional(),
  result: z.enum(ASSESSMENT_RESULT_VALUES).nullable().optional(),
  homework: z.string().trim().max(2000).nullable().optional(),
  nextLesson: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  // Lesson-type detail (PRD §13): Qaida lesson and page, exercise, Tajweed topic.
  qaidaLesson: z.int().min(1).max(60).nullable().optional(),
  qaidaPage: z.int().min(1).max(300).nullable().optional(),
  exercise: z.string().trim().max(500).nullable().optional(),
  tajweedTopic: z.string().trim().max(40).nullable().optional(),
  mistakes: z.array(mistakeSchema).max(300).optional(),
});
