'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import {
  acceptConsents,
  changeMyGuardian,
  closeAccount,
  decideGuardianRequest,
  resendGuardianLink,
  setChildArchived,
  unlinkChild,
  updateChild,
  updateProfile,
  withdrawConsent,
} from '@/lib/api/account';
import {
  ACCEPTABLE_CONSENTS,
  GUARDIAN_RELATIONS,
  type GuardianConsentView,
} from '@/lib/api/account-shared';
import { toActionError, type ActionResult } from '@/lib/api/errors';
import { isCountryCode } from '@/lib/countries';

const invalid = { ok: false, error: { code: 'validation-failed' } } as const;
const uuid = z.uuid();

async function run<T>(call: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await call();
    refresh();
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  city: z
    .string()
    .trim()
    .max(120)
    .transform((value) => value || null),
  country: z.string().refine(isCountryCode),
  gender: z.enum(['MALE', 'FEMALE', '']).transform((value) => (value === '' ? null : value)),
  preferredLanguage: z.enum(['en', 'ur']),
  timezone: z.string().min(1).max(64),
});

/** PATCH /me. Returns the saved language so the page can switch to it. */
export async function saveProfileAction(
  input: unknown,
): Promise<ActionResult<{ preferredLanguage: 'en' | 'ur' }>> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return run(async () => {
    const me = await updateProfile(parsed.data);
    return { preferredLanguage: me.preferredLanguage };
  });
}

const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.email(),
  phone: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s()-]/g, ''))
    .pipe(z.string().regex(/^\+[1-9]\d{6,14}$/)),
  relation: z.enum(GUARDIAN_RELATIONS),
});

/** PUT /me/guardian: a minor names a different parent or guardian. */
export async function changeGuardianAction(
  input: unknown,
): Promise<ActionResult<GuardianConsentView>> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return run(() => changeMyGuardian(parsed.data));
}

export async function resendGuardianAction(): Promise<ActionResult<GuardianConsentView>> {
  return run(() => resendGuardianLink());
}

/** Confirms or declines a request addressed to the signed-in person. */
export async function decideGuardianAction(
  id: string,
  decision: 'confirm' | 'decline',
): Promise<ActionResult<{ state: 'CONFIRMED' | 'DECLINED' }>> {
  if (!uuid.safeParse(id).success || (decision !== 'confirm' && decision !== 'decline')) {
    return invalid;
  }
  return run(async () => ({ state: (await decideGuardianRequest(id, decision)).state }));
}

export async function acceptConsentsAction(types: unknown): Promise<ActionResult<null>> {
  const parsed = z.array(z.enum(ACCEPTABLE_CONSENTS)).min(1).safeParse(types);
  if (!parsed.success) return invalid;
  return run(async () => {
    await acceptConsents(parsed.data);
    return null;
  });
}

export async function withdrawConsentAction(id: string): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return invalid;
  return run(async () => {
    await withdrawConsent(id);
    return null;
  });
}

/** POST /me/account/closure. The client signs out once this succeeds. */
export async function closeAccountAction(reason: unknown): Promise<ActionResult<null>> {
  const parsed = z
    .string()
    .trim()
    .max(500)
    .optional()
    .safeParse(reason || undefined);
  if (!parsed.success) return invalid;
  try {
    await closeAccount(parsed.data);
    return { ok: true, data: null };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}

// ── A parent's children ─────────────────────────────────────────────────────

const childSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  dateOfBirth: z.iso.date().optional(),
  gender: z.enum(['MALE', 'FEMALE']).optional(),
  relation: z.enum(GUARDIAN_RELATIONS).optional(),
});

export async function updateChildAction(id: string, input: unknown): Promise<ActionResult<null>> {
  const parsed = childSchema.safeParse(input);
  if (!uuid.safeParse(id).success || !parsed.success) return invalid;
  const body = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  );
  if (Object.keys(body).length === 0) return invalid;
  return run(async () => {
    await updateChild(id, body);
    return null;
  });
}

export async function setChildArchivedAction(
  id: string,
  archived: boolean,
): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return invalid;
  return run(async () => {
    await setChildArchived(id, archived === true);
    return null;
  });
}

export async function unlinkChildAction(id: string): Promise<ActionResult<null>> {
  if (!uuid.safeParse(id).success) return invalid;
  return run(async () => {
    await unlinkChild(id);
    return null;
  });
}
