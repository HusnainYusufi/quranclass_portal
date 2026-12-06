/** Constants shared with Client Components (no server-only imports here). */

export const LESSON_TYPES = [
  'SABAQ',
  'SABQI',
  'MANZIL',
  'QAIDA_LESSON',
  'NAZRA',
  'TAJWEED',
  'REVISION',
] as const;
export type LessonType = (typeof LESSON_TYPES)[number];
