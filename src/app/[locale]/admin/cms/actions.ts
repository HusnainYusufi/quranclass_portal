'use server';

import { z } from 'zod';
import {
  CMS_IMAGE_MAX_BYTES,
  CMS_IMAGE_TYPES,
  CMS_LOCALES,
  completeCmsUpload,
  createBlogPost,
  createCmsPage,
  createCmsUpload,
  createFaq,
  createTestimonial,
  deleteFaq,
  deleteTestimonial,
  setBlogPostStatus,
  setCmsPageStatus,
  updateBlogPost,
  updateCmsPage,
  updateFaq,
  updateTestimonial,
} from '@/lib/api/admin-cms';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import type { UploadTicket } from '@/lib/api/types';

const id = z.uuid();
const locale = z.enum(CMS_LOCALES);
const slug = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
/** Empty clears the field on update; on create, empty fields are left out. */
const optional = (max: number) => z.string().trim().max(max);

function withoutEmpty<T extends Record<string, unknown>>(fields: T): T {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== '')) as T;
}
const action = z.enum(['publish', 'unpublish', 'archive']);
/** Every CMS change refreshes this page and the cached public site ('cms' tag). */
const refreshPage = { refreshPage: true, tags: ['cms'] };

const pageFields = {
  slug,
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(100_000),
  seoTitle: optional(70),
  seoDescription: optional(170),
};

/** Creates (with a locale) or updates a page; returns its id. */
export async function savePageAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    z.object({ id: id.optional(), locale: locale.optional(), ...pageFields }),
    input,
    async ({ id, locale, ...fields }) => {
      if (id) return { id: (await updateCmsPage(id, fields)).id };
      if (!locale) throw new Error('locale is required to create a page');
      return { id: (await createCmsPage({ ...withoutEmpty(fields), locale })).id };
    },
    refreshPage,
  );
}

export async function pageStatusAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id, action }),
    input,
    async ({ id, action }) => {
      await setCmsPageStatus(id, action);
      return undefined;
    },
    refreshPage,
  );
}

const postFields = {
  ...pageFields,
  excerpt: optional(500),
  authorName: z.string().trim().min(2).max(120),
  tags: z.array(z.string().trim().min(1).max(40)).max(10),
  coverFileId: z.uuid().nullable().optional(),
};

/** Creates or updates a blog post. A new cover is verified before it is attached. */
export async function savePostAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(
    z.object({
      id: id.optional(),
      locale: locale.optional(),
      newCover: z.boolean(),
      ...postFields,
    }),
    input,
    async ({ id, locale, newCover, coverFileId, ...fields }) => {
      if (newCover && coverFileId) await completeCmsUpload(coverFileId);
      if (id) {
        const cover = newCover || coverFileId === null ? { coverFileId } : {};
        return { id: (await updateBlogPost(id, { ...fields, ...cover })).id };
      }
      if (!locale) throw new Error('locale is required to create a post');
      return {
        id: (
          await createBlogPost({
            ...withoutEmpty(fields),
            locale,
            ...(coverFileId ? { coverFileId } : {}),
          })
        ).id,
      };
    },
    refreshPage,
  );
}

export async function postStatusAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id, action }),
    input,
    async ({ id, action }) => {
      await setBlogPostStatus(id, action);
      return undefined;
    },
    refreshPage,
  );
}

export async function createCoverUploadAction(input: unknown): Promise<ActionResult<UploadTicket>> {
  return runAction(
    z.object({
      contentType: z.enum(CMS_IMAGE_TYPES),
      sizeBytes: z.number().int().min(1).max(CMS_IMAGE_MAX_BYTES),
      fileName: z.string().trim().min(1).max(200).optional(),
    }),
    input,
    createCmsUpload,
  );
}

const faqSchema = z.object({
  id: id.optional(),
  locale,
  category: z.string().trim().min(2).max(60),
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(5).max(5_000),
  sortOrder: z.number().int().min(0).max(10_000),
  published: z.boolean(),
});

export async function saveFaqAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    faqSchema,
    input,
    async ({ id, ...fields }) => {
      if (id) await updateFaq(id, fields);
      else await createFaq(fields);
      return undefined;
    },
    refreshPage,
  );
}

export async function deleteFaqAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id }),
    input,
    async ({ id }) => {
      await deleteFaq(id);
      return undefined;
    },
    refreshPage,
  );
}

const testimonialSchema = z.object({
  id: id.optional(),
  locale,
  authorName: z.string().trim().min(2).max(120),
  authorRole: optional(120),
  quote: z.string().trim().min(10).max(1_000),
  sortOrder: z.number().int().min(0).max(10_000),
  published: z.boolean(),
  /** Required to create: the person agreed to be quoted under this name. */
  consentConfirmed: z.boolean(),
});

export async function saveTestimonialAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    testimonialSchema.refine((body) => body.id !== undefined || body.consentConfirmed),
    input,
    async ({ id, consentConfirmed, ...fields }) => {
      if (id) await updateTestimonial(id, fields);
      else if (consentConfirmed) await createTestimonial(withoutEmpty(fields));
      return undefined;
    },
    refreshPage,
  );
}

export async function deleteTestimonialAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id }),
    input,
    async ({ id }) => {
      await deleteTestimonial(id);
      return undefined;
    },
    refreshPage,
  );
}
