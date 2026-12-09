'use server';

import { z } from 'zod';
import { confirmGuardianLink, declineGuardianLink } from '@/lib/api/account';
import { toActionError, type ActionResult } from '@/lib/api/errors';

const token = z.string().regex(/^[0-9a-f-]{36}\.[0-9a-f]{64}$/);

/** The guardian answers from the emailed link. Declining needs no account. */
export async function decideLinkAction(
  value: string,
  decision: 'confirm' | 'decline',
): Promise<ActionResult<{ state: 'CONFIRMED' | 'DECLINED' }>> {
  if (!token.safeParse(value).success) {
    return { ok: false, error: { code: 'guardian-link-invalid' } };
  }
  try {
    const result =
      decision === 'confirm' ? await confirmGuardianLink(value) : await declineGuardianLink(value);
    return { ok: true, data: { state: result.state } };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
