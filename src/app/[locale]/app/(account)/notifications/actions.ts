'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/api/errors';
import {
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '@/lib/api/notifications';
import { runAction } from '@/lib/api/run-action';

/** POST /notifications/:id/read. */
export async function markReadAction(id: string): Promise<ActionResult<null>> {
  return runAction(
    z.uuid(),
    id,
    async (value) => {
      await markNotificationRead(value);
      return null;
    },
    { refreshPage: true },
  );
}

/** POST /notifications/read-all. */
export async function markAllReadAction(): Promise<ActionResult<number>> {
  return runAction(
    z.undefined(),
    undefined,
    async () => (await markAllNotificationsRead()).updated,
    { refreshPage: true },
  );
}

const preferenceSchema = z.object({
  channel: z.enum(['EMAIL', 'SMS', 'PUSH', 'WHATSAPP']),
  enabled: z.boolean(),
});

/** PUT /me/notification-preferences for one channel; in-app stays on. */
export async function setChannelAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(
    preferenceSchema,
    input,
    async ({ channel, enabled }) => {
      await updateNotificationPreferences({ [channel]: enabled });
      return null;
    },
    { refreshPage: true },
  );
}
