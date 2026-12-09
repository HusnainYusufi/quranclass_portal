'use server';

import { z } from 'zod';
import { bookmarkSchema } from '@/components/lms/schemas';
import type { ActionResult } from '@/lib/api/errors';
import { addBookmark, removeBookmark } from '@/lib/api/lms';
import type { Bookmark } from '@/lib/api/lms-shared';
import { runAction } from '@/lib/api/run-action';

/** POST /students/:id/bookmarks: the learner saves a place in the Quran. */
export async function addBookmarkAction(input: unknown): Promise<ActionResult<Bookmark>> {
  return runAction(
    bookmarkSchema,
    input,
    ({ studentId, ...body }) => addBookmark(studentId, body),
    { refreshPage: true },
  );
}

export async function removeBookmarkAction(input: unknown): Promise<ActionResult<void>> {
  return runAction(
    z.object({ bookmarkId: z.uuid() }),
    input,
    ({ bookmarkId }) => removeBookmark(bookmarkId),
    { refreshPage: true },
  );
}
