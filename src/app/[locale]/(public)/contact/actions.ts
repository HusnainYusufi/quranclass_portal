'use server';

import { z } from 'zod';
import { sendContactMessage } from '@/lib/api/contact';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import { CONTACT_LIMITS, CONTACT_PHONE, CONTACT_TOPICS } from '@/lib/contact-shared';

const contactSchema = z.object({
  name: z.string().trim().min(CONTACT_LIMITS.nameMin).max(CONTACT_LIMITS.nameMax),
  email: z.email().max(254),
  phone: z
    .string()
    .trim()
    .regex(CONTACT_PHONE)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(CONTACT_LIMITS.messageMin).max(CONTACT_LIMITS.messageMax),
  locale: z.enum(['en', 'ur']),
  website: z.string().max(200).optional(),
});

/** POST /contact; returns the reference number shown to the visitor. */
export async function sendContactAction(input: unknown): Promise<ActionResult<string>> {
  return runAction(contactSchema, input, async (body) => (await sendContactMessage(body)).number);
}
