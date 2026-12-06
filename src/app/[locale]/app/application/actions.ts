'use server';

import { z } from 'zod';
import {
  addQualification,
  attachDocument,
  completeUpload,
  createTeacherUpload,
  removeDocument,
  removeQualification,
  setPayoutAccount,
  startApplication,
  submitApplication,
  updateApplication,
} from '@/lib/api/applications';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import {
  AGE_GROUPS,
  DOCUMENT_CONTENT_TYPES,
  DOCUMENT_TYPES,
  GENDERS,
  PAYOUT_METHODS,
  QUALIFICATION_TYPES,
  SPECIALIZATIONS,
  VIDEO_TYPES,
  type Application,
  type UploadTicket,
} from '@/lib/api/types';

const id = z.uuid();
const text = (max: number) => z.string().trim().min(1).max(max);
const nullableText = (max: number) => z.string().trim().max(max).nullable();
const minor = z.number().int().min(0).max(100_000_000).nullable();

const startSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  gender: z.enum(GENDERS),
});

/** POST /teacher-applications: opens a draft, then shows the form. */
export async function startApplicationAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(startSchema, input, startApplication, { refreshPage: true });
}

const referenceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  relation: z.string().trim().min(2).max(80),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  email: z.email().optional(),
});

const updateSchema = z.object({
  id,
  changes: z
    .object({
      displayName: z.string().trim().min(2).max(120),
      gender: z.enum(GENDERS),
      dateOfBirth: z.iso.date(),
      city: text(120),
      country: z.string().regex(/^[A-Z]{2}$/),
      cnic: z.string().regex(/^\d{5}-?\d{7}-?\d$/),
      institute: nullableText(200),
      yearsExperience: z.number().int().min(0).max(80),
      experienceSummary: nullableText(4000),
      specializations: z.array(z.enum(SPECIALIZATIONS)).min(1).max(SPECIALIZATIONS.length),
      languages: z
        .array(z.string().regex(/^[a-z]{2,3}$/))
        .min(1)
        .max(10),
      ageGroups: z.array(z.enum(AGE_GROUPS)).min(1).max(AGE_GROUPS.length),
      timezone: text(64),
      availabilityNote: nullableText(1000),
      expectedHourlyFeeMinor: minor,
      expectedMonthlyFeeMinor: minor,
      headline: nullableText(160),
      bio: nullableText(4000),
      references: z.array(referenceSchema).max(5),
    })
    .partial()
    .refine((changes) => Object.keys(changes).length > 0),
});

/** PATCH /teacher-applications/:id with the fields of one step. */
export async function updateApplicationAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(updateSchema, input, ({ id, changes }) => updateApplication(id, changes));
}

const qualificationSchema = z.object({
  id,
  qualification: z.object({
    type: z.enum(QUALIFICATION_TYPES),
    title: z.string().trim().min(2).max(200),
    institution: text(200).optional(),
    year: z.number().int().min(1900).max(2200).optional(),
    documentId: z.uuid().optional(),
  }),
});

export async function addQualificationAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(qualificationSchema, input, ({ id, qualification }) =>
    addQualification(id, qualification),
  );
}

const removeSchema = z.object({ id, itemId: z.uuid() });

export async function removeQualificationAction(
  input: unknown,
): Promise<ActionResult<Application>> {
  return runAction(removeSchema, input, ({ id, itemId }) => removeQualification(id, itemId));
}

const uploadSchema = z.object({
  contentType: z.enum([...DOCUMENT_CONTENT_TYPES, ...VIDEO_TYPES]),
  sizeBytes: z.number().int().positive(),
  fileName: z.string().max(255).optional(),
});

/** POST /files/uploads: the browser then PUTs the bytes straight to storage. */
export async function createUploadAction(input: unknown): Promise<ActionResult<UploadTicket>> {
  return runAction(uploadSchema, input, createTeacherUpload);
}

const attachSchema = z.object({ id, type: z.enum(DOCUMENT_TYPES), fileId: z.uuid() });

/** POST /files/:id/complete, then POST /teacher-applications/:id/documents. */
export async function attachDocumentAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(attachSchema, input, async ({ id, type, fileId }) => {
    await completeUpload(fileId);
    return attachDocument(id, { type, fileId });
  });
}

export async function removeDocumentAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(removeSchema, input, ({ id, itemId }) => removeDocument(id, itemId));
}

const payoutSchema = z.object({
  id,
  account: z.discriminatedUnion('method', [
    z.object({
      method: z.literal('BANK_TRANSFER'),
      accountTitle: text(120),
      accountNumber: z.string().trim().min(6).max(40),
      bankName: text(120),
    }),
    z.object({
      method: z.enum(
        PAYOUT_METHODS.filter((m) => m !== 'BANK_TRANSFER') as ['JAZZCASH', 'EASYPAISA'],
      ),
      accountTitle: text(120),
      accountNumber: z.string().trim().min(6).max(40),
    }),
  ]),
});

/** PUT /teacher-applications/:id/payout-account */
export async function setPayoutAccountAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(payoutSchema, input, ({ id, account }) => setPayoutAccount(id, account));
}

const submitSchema = z.object({
  id,
  acceptAgreement: z.literal(true),
  acceptCodeOfConduct: z.literal(true),
});

/** POST /teacher-applications/:id/submit; a 400 lists what is missing. */
export async function submitApplicationAction(input: unknown): Promise<ActionResult<Application>> {
  return runAction(submitSchema, input, ({ id }) => submitApplication(id), { refreshPage: true });
}
