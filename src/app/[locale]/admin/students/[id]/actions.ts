'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { changeAccountStatus, updateAdminUser } from '@/lib/api/admin-accounts';
import type { AdminAccountAction } from '@/lib/api/account-shared';
import { toActionError, type ActionResult } from '@/lib/api/errors';
import { isCountryCode } from '@/lib/countries';

const uuid = z.uuid();
const invalid = { ok: false, error: { code: 'validation-failed' } } as const;
const ACTIONS: readonly AdminAccountAction[] = ['suspend', 'reactivate', 'deactivate'];

/** Suspend, reactivate or deactivate a student, parent or child account, with a reason. */
export async function accountStatusAction(
  id: string,
  action: AdminAccountAction,
  reason: string,
): Promise<ActionResult<null>> {
  const text = reason?.trim() ?? '';
  if (!uuid.safeParse(id).success || !ACTIONS.includes(action) || text.length < 3) return invalid;
  try {
    await changeAccountStatus(id, action, text.slice(0, 500));
    refresh();
    return { ok: true, data: null };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}

const updateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    dateOfBirth: z.iso.date(),
    gender: z.enum(['MALE', 'FEMALE']).nullable(),
    city: z.string().trim().max(120).nullable(),
    country: z.string().refine(isCountryCode),
    preferredLanguage: z.enum(['en', 'ur']),
    timezone: z.string().min(1).max(64),
  })
  .partial();

/** PATCH /admin/users/:id with only the fields that changed. */
export async function updateAccountAction(id: string, input: unknown): Promise<ActionResult<null>> {
  const parsed = updateSchema.safeParse(input);
  if (!uuid.safeParse(id).success || !parsed.success) return invalid;
  const body = Object.fromEntries(
    Object.entries(parsed.data)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, key === 'city' && value === '' ? null : value]),
  );
  if (Object.keys(body).length === 0) return invalid;
  try {
    await updateAdminUser(id, body);
    refresh();
    return { ok: true, data: null };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
