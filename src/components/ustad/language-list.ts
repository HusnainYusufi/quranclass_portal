/** Languages an Ustad may teach in (ISO 639), as offered in the catalog filter. */
export const TEACHING_LANGUAGES = ['ur', 'en', 'ar', 'pa', 'ps', 'sd'] as const;
export type TeachingLanguage = (typeof TEACHING_LANGUAGES)[number];

export function isTeachingLanguage(code: string): code is TeachingLanguage {
  return (TEACHING_LANGUAGES as readonly string[]).includes(code);
}
