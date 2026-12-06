/** Policy pages linked from the footer and onboarding (PRD §4). Content comes later from the CMS. */
export const LEGAL_SLUGS = [
  'privacy',
  'terms',
  'refunds',
  'child-safety',
  'community-guidelines',
  'cookies',
  'teacher-agreement',
] as const;

export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export function isLegalSlug(value: string): value is LegalSlug {
  return (LEGAL_SLUGS as readonly string[]).includes(value);
}
