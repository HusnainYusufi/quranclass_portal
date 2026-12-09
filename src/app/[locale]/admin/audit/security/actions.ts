'use server';

import { z } from 'zod';
import { verifyAuditChain } from '@/lib/api/admin-security';
import type { AuditIntegrity } from '@/lib/api/admin-security-shared';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** Checks the whole audit hash chain now and re-renders the page with the result. */
export async function verifyAuditChainAction(): Promise<ActionResult<AuditIntegrity>> {
  return runAction(z.undefined(), undefined, () => verifyAuditChain(), { refreshPage: true });
}
