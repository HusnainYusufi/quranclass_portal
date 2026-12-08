'use server';

import { z } from 'zod';
import type { ObserverToken } from '@/lib/api/classes';
import { getClassChatLog, refreshObserverToken } from '@/lib/api/classroom-live';
import type { ChatMessage } from '@/lib/api/classroom-live-shared';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

/** A fresh token for the same open observation, so a dropped observer rejoins. */
export async function refreshObserverTokenAction(
  input: unknown,
): Promise<ActionResult<ObserverToken>> {
  return runAction(z.object({ logId: z.uuid() }), input, ({ logId }) =>
    refreshObserverToken(logId),
  );
}

/** The class chat, read-only, beside the observed class. */
export async function chatLogAction(input: unknown): Promise<ActionResult<ChatMessage[]>> {
  return runAction(z.object({ sessionId: z.uuid() }), input, ({ sessionId }) =>
    getClassChatLog(sessionId),
  );
}
