/** Client-safe constants for the public contact form (backend support/contact.contracts.ts). */

export const CONTACT_TOPICS = [
  'GENERAL',
  'ADMISSIONS',
  'PRICING',
  'TEACHING',
  'TECHNICAL',
  'PARTNERSHIP',
  'SAFEGUARDING',
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_STATUSES = ['NEW', 'HANDLED', 'SPAM'] as const;

export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const CONTACT_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  messageMin: 10,
  messageMax: 5000,
  phoneMax: 32,
} as const;

/** Digits, spaces, brackets and dashes, with an optional leading "+". */
export const CONTACT_PHONE = /^\+?[0-9 ()-]{7,32}$/;

export function isContactTopic(value: unknown): value is ContactTopic {
  return typeof value === 'string' && (CONTACT_TOPICS as readonly string[]).includes(value);
}
