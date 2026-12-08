'use server';

import { z } from 'zod';
import { announcementSchema } from '@/components/lms/schemas';
import {
  createAnnouncement,
  setAnnouncementStatus,
  updateAnnouncement,
} from '@/lib/api/announcements';
import type { ActionResult } from '@/lib/api/errors';
import type { Announcement } from '@/lib/api/lms-shared';
import { runAction } from '@/lib/api/run-action';

const refresh = { refreshPage: true } as const;

export async function createAnnouncementAction(
  input: unknown,
): Promise<ActionResult<Announcement>> {
  return runAction(announcementSchema, input, (body) => createAnnouncement(body), refresh);
}

export async function updateAnnouncementAction(
  input: unknown,
): Promise<ActionResult<Announcement>> {
  return runAction(
    announcementSchema.partial().extend({ id: z.uuid() }),
    input,
    ({ id, ...body }) => updateAnnouncement(id, body),
    refresh,
  );
}

/** Publish a draft, or archive a draft or published announcement. */
export async function setAnnouncementStatusAction(
  input: unknown,
): Promise<ActionResult<Announcement>> {
  return runAction(
    z.object({ id: z.uuid(), action: z.enum(['publish', 'archive']) }),
    input,
    ({ id, action }) => setAnnouncementStatus(id, action),
    refresh,
  );
}
