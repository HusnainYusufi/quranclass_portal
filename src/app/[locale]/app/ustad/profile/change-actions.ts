'use server';

import { z } from 'zod';
import { completeUpload, createTeacherUpload } from '@/lib/api/applications';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  AGE_GROUPS,
  DOCUMENT_CONTENT_TYPES,
  QUALIFICATION_TYPES,
  SPECIALIZATIONS,
  VIDEO_TYPES,
  type UploadedFile,
  type UploadTicket,
} from '@/lib/api/types';
import { createChangeRequest, withdrawChangeRequest } from '@/lib/api/ustad-lifecycle';
import { IDENTITY_DOCUMENT_TYPES, type ChangeRequest } from '@/lib/api/ustad-lifecycle-shared';

const id = z.uuid();
const note = z.string().trim().max(1000).optional();

/** POST /files/uploads (purpose TEACHER_DOCUMENT): the browser PUTs the bytes. */
export async function createChangeUploadAction(
  input: unknown,
): Promise<ActionResult<UploadTicket>> {
  return runAction(
    z.object({
      contentType: z.enum([...DOCUMENT_CONTENT_TYPES, ...VIDEO_TYPES]),
      sizeBytes: z.number().int().positive(),
      fileName: z.string().max(255).optional(),
    }),
    input,
    createTeacherUpload,
  );
}

/** POST /files/:id/complete: the API checks what arrived, then scans it. */
export async function completeChangeUploadAction(
  input: unknown,
): Promise<ActionResult<UploadedFile>> {
  return runAction(z.object({ fileId: id }), input, ({ fileId }) => completeUpload(fileId));
}

const body = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('PROFILE_DETAILS'),
    details: z
      .object({
        displayName: z.string().trim().min(2).max(120).optional(),
        languages: z.array(z.string().min(2).max(8)).min(1).max(10).optional(),
        specializations: z.array(z.enum(SPECIALIZATIONS)).min(1).optional(),
        ageGroups: z.array(z.enum(AGE_GROUPS)).min(1).optional(),
        yearsExperience: z.int().min(0).max(80).optional(),
      })
      .refine((details) => Object.keys(details).length > 0),
    note,
  }),
  z.object({
    kind: z.literal('QUALIFICATION'),
    qualification: z.object({
      type: z.enum(QUALIFICATION_TYPES),
      title: z.string().trim().min(2).max(200),
      institution: z.string().trim().min(2).max(200).optional(),
      year: z.int().min(1950).max(2100).optional(),
    }),
    fileId: id.optional(),
    note,
  }),
  z.object({ kind: z.enum(['PHOTO', 'INTRO_VIDEO']), fileId: id, note }),
  z.object({
    kind: z.literal('IDENTITY_DOCUMENTS'),
    documents: z
      .array(z.object({ type: z.enum(IDENTITY_DOCUMENT_TYPES), fileId: id }))
      .min(1)
      .max(3),
    note,
  }),
]);

/**
 * POST /me/teacher-profile/change-requests. The key comes from the client,
 * made once per attempt, so a retried submit never files twice.
 */
export async function createChangeRequestAction(
  input: unknown,
): Promise<ActionResult<ChangeRequest>> {
  return runAction(
    z.object({ idempotencyKey: z.string().min(8).max(128), request: body }),
    input,
    ({ idempotencyKey, request }) => createChangeRequest(request, idempotencyKey),
    { refreshPage: true },
  );
}

export async function withdrawChangeRequestAction(
  input: unknown,
): Promise<ActionResult<ChangeRequest>> {
  return runAction(z.object({ id }), input, ({ id }) => withdrawChangeRequest(id), {
    refreshPage: true,
  });
}
