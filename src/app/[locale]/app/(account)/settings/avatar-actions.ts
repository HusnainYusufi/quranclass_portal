'use server';

import { z } from 'zod';
import { AVATAR_TYPES, createAvatarUpload, setAvatar } from '@/lib/api/avatar';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import type { UploadTicket } from '@/lib/api/types';

const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

const uploadSchema = z.object({
  contentType: z.enum(AVATAR_TYPES),
  sizeBytes: z.number().int().min(1).max(AVATAR_MAX_BYTES),
  fileName: z.string().max(200).optional(),
});

export async function createAvatarUploadAction(
  input: unknown,
): Promise<ActionResult<UploadTicket>> {
  return runAction(uploadSchema, input, (body) => createAvatarUpload(body));
}

/** Checks the uploaded photo and makes it the profile photo, or removes it with null. */
export async function setAvatarAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ fileId: z.uuid().nullable() }),
    input,
    async ({ fileId }) => {
      await setAvatar(fileId);
      return undefined;
    },
    { refreshPage: true },
  );
}
