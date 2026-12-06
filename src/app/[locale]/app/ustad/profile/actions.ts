'use server';

import { z } from 'zod';
import { acceptTeacherAgreement, updateOwnTeacherProfile } from '@/lib/api/applications';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import type { OwnTeacherProfile } from '@/lib/api/types';

const agreementSchema = z.object({ acceptAgreement: z.literal(true) });

/** POST /me/teacher-profile/agreement: the last step before the profile goes live. */
export async function acceptAgreementAction(
  input: unknown,
): Promise<ActionResult<OwnTeacherProfile>> {
  return runAction(agreementSchema, input, () => acceptTeacherAgreement(), { refreshPage: true });
}

const profileSchema = z
  .object({
    acceptingBookings: z.boolean(),
    headline: z.string().trim().max(160).nullable(),
    bio: z.string().trim().max(4000).nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0);

/** PATCH /me/teacher-profile: pause or resume bookings, headline and bio. */
export async function updateProfileAction(
  input: unknown,
): Promise<ActionResult<OwnTeacherProfile>> {
  return runAction(profileSchema, input, updateOwnTeacherProfile, { refreshPage: true });
}
