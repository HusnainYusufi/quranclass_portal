'use server';

import { z } from 'zod';
import { approveCertificate, decideCertificate } from '@/lib/api/admin-learning';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** Approves and issues a certificate. Hifz certificates need the academic assessment written down. */
export async function approveCertificateAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      id: z.uuid(),
      academicAssessment: z.string().trim().min(3).max(2000).optional(),
    }),
    input,
    async ({ id, academicAssessment }) => {
      await approveCertificate(id, academicAssessment);
      return undefined;
    },
    { refreshPage: true },
  );
}

/** Rejects a pending request or revokes an issued certificate, with a reason. */
export async function decideCertificateAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({
      id: z.uuid(),
      action: z.enum(['reject', 'revoke']),
      reason: z.string().trim().min(3).max(1000),
    }),
    input,
    async ({ id, action, reason }) => {
      await decideCertificate(id, action, reason);
      return undefined;
    },
    { refreshPage: true },
  );
}
