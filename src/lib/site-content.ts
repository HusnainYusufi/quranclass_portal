/**
 * CMS page slugs with a fixed place on the public site (PRD §4). Staff
 * publish a page with one of these slugs in admin → CMS → Pages, in English
 * and Urdu, and it appears there; until then the page shows its built-in
 * sections only. Slugs here are never served as standalone "/{slug}" pages.
 */
export const SITE_SLOTS = {
  /** A short banner at the top of the home page (title + one or two lines). */
  homeAnnouncement: 'home-announcement',
  /** "Our story": mission and vision, on /about. */
  about: 'about',
  /** Extra guidance on /how-it-works, under the steps. */
  howItWorks: 'how-it-works',
  /** Custom plans, Ramadan programs and other notes on /pricing. */
  pricing: 'pricing',
  /** An introduction on /help, above the topics. */
  help: 'help',
  /** Office hours, address or other channels on /contact. */
  contact: 'contact',
} as const;

const RESERVED: ReadonlySet<string> = new Set(Object.values(SITE_SLOTS));

/** True for slugs that belong to a fixed slot rather than a page of their own. */
export function isReservedCmsSlug(slug: string): boolean {
  return RESERVED.has(slug);
}
