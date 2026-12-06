'use server';

import { z } from 'zod';
import { confirmPhoneCode, completeOnboarding, requestPhoneCode } from '@/lib/api/me';
import { toActionError, type ActionResult } from '@/lib/api/errors';
import {
  ACCOUNT_TYPES,
  GENDER_PREFERENCES,
  GENDERS,
  LEARNER_LEVELS,
  SPECIALIZATIONS,
  UI_LANGUAGES,
  type OnboardingRequest,
  type PhoneCodeSent,
} from '@/lib/api/types';
import { homePathFor, toRoles } from '@/lib/auth/roles';
import { isCountryCode } from '@/lib/countries';

const phoneSchema = z.string().regex(/^\+[1-9]\d{7,14}$/);
const codeSchema = z.string().regex(/^\d{6}$/);

const onboardingSchema = z.object({
  accountType: z.enum(ACCOUNT_TYPES),
  dateOfBirth: z.iso.date(),
  country: z.string().refine(isCountryCode),
  city: z.string().trim().max(100).optional(),
  gender: z.enum(GENDERS).optional(),
  preferredLanguage: z.enum(UI_LANGUAGES),
  timezone: z.string().min(1).max(64),
  acceptTerms: z.literal(true),
  acceptPrivacy: z.literal(true),
  acceptMonitoring: z.literal(true),
  learner: z
    .object({
      learningObjective: z.enum(SPECIALIZATIONS),
      currentLevel: z.enum(LEARNER_LEVELS),
      genderPreference: z.enum(GENDER_PREFERENCES).optional(),
    })
    .optional(),
  guardian: z
    .object({
      fullName: z.string().trim().min(1).max(120),
      email: z.email(),
      phone: phoneSchema,
      relation: z.string().min(1).max(40),
    })
    .optional(),
}) satisfies z.ZodType<OnboardingRequest>;

const invalid = { ok: false, error: { code: 'validation-failed' } } as const;

/** Sends a verification code by SMS (POST /me/phone/verification). */
export async function sendPhoneCode(phone: string): Promise<ActionResult<PhoneCodeSent>> {
  const parsed = phoneSchema.safeParse(phone);
  if (!parsed.success) return invalid;
  try {
    return { ok: true, data: await requestPhoneCode(parsed.data) };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}

/** Confirms the SMS code (POST /me/phone/verification/confirm). */
export async function confirmPhone(code: string): Promise<ActionResult> {
  const parsed = codeSchema.safeParse(code);
  if (!parsed.success) return invalid;
  try {
    await confirmPhoneCode(parsed.data);
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}

/**
 * Completes onboarding (POST /me/onboarding). Returns the locale-less home
 * path for the new roles; the client adds the locale when it navigates.
 */
export async function finishOnboarding(input: unknown): Promise<ActionResult<{ home: string }>> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return invalid;
  try {
    const me = await completeOnboarding(parsed.data);
    const home = homePathFor({
      roles: toRoles(me.roles),
      accountType: me.accountType,
      onboarded: me.onboarded,
    });
    return { ok: true, data: { home } };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
