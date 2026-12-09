'use server';

import { z } from 'zod';
import type { PushConfig } from '@/lib/api/admin-platform-shared';
import type { ActionResult } from '@/lib/api/errors';
import { subscribePush, unsubscribePush } from '@/lib/api/push';
import { runAction } from '@/lib/api/run-action';

const subscriptionSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  expirationTime: z.number().int().positive().nullable().optional(),
  userAgent: z.string().max(300).optional(),
});

/** Saves this browser's push subscription for the signed-in user. */
export async function subscribePushAction(input: unknown): Promise<ActionResult<PushConfig>> {
  return runAction(subscriptionSchema, input, (subscription) => subscribePush(subscription));
}

export async function unsubscribePushAction(input: unknown): Promise<ActionResult<PushConfig>> {
  return runAction(z.object({ endpoint: z.url().max(1000) }), input, ({ endpoint }) =>
    unsubscribePush(endpoint),
  );
}
