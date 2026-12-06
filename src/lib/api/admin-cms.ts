import 'server-only';
import { apiRequest } from './client';
import type { Page, UploadTicket } from './types';
import type { CmsLocale } from './admin-cms-shared';
import type { CmsImageType } from './admin-cms-shared';
export { CMS_IMAGE_TYPES, CMS_IMAGE_MAX_BYTES, type CmsImageType } from './admin-cms-shared';
export { CMS_LOCALES, type CmsLocale } from './admin-cms-shared';

/** Website content (backend `cms` module, PRD §4). Every item is per language. */

export const CONTENT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type PublishAction = 'publish' | 'unpublish' | 'archive';

export interface CmsPage {
  id: string;
  slug: string;
  locale: CmsLocale;
  title: string;
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
  status: ContentStatus;
  publishedAt: string | null;
  updatedAt: string;
}

export interface CmsPageInput {
  slug: string;
  title: string;
  body: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  locale: CmsLocale;
  title: string;
  excerpt: string | null;
  body: string;
  coverUrl: string | null;
  authorName: string;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  status: ContentStatus;
  publishedAt: string | null;
  updatedAt: string;
}

export type BlogPostSummary = Omit<BlogPost, 'body'>;

export interface BlogPostInput {
  slug: string;
  title: string;
  excerpt?: string;
  body: string;
  coverFileId?: string | null;
  authorName: string;
  tags: string[];
  seoTitle?: string;
  seoDescription?: string;
}

export interface Faq {
  id: string;
  locale: CmsLocale;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  published: boolean;
}

export interface FaqInput {
  locale: CmsLocale;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  published: boolean;
}

export interface Testimonial {
  id: string;
  locale: CmsLocale;
  authorName: string;
  authorRole: string | null;
  quote: string;
  sortOrder: number;
  published: boolean;
}

export interface TestimonialInput {
  locale: CmsLocale;
  authorName: string;
  authorRole?: string;
  quote: string;
  sortOrder: number;
  published: boolean;
}

const auth = 'required' as const;
const base = '/admin/cms';

// Pages ----------------------------------------------------------------------

export function listCmsPages(locale?: CmsLocale): Promise<CmsPage[]> {
  return apiRequest<CmsPage[]>(`${base}/pages`, { query: { locale }, auth });
}

export function getCmsPage(id: string): Promise<CmsPage> {
  return apiRequest<CmsPage>(`${base}/pages/${id}`, { auth });
}

export function createCmsPage(input: CmsPageInput & { locale: CmsLocale }): Promise<CmsPage> {
  return apiRequest<CmsPage>(`${base}/pages`, { method: 'POST', body: input, auth });
}

export function updateCmsPage(id: string, input: Partial<CmsPageInput>): Promise<CmsPage> {
  return apiRequest<CmsPage>(`${base}/pages/${id}`, { method: 'PATCH', body: input, auth });
}

export function setCmsPageStatus(id: string, action: PublishAction): Promise<CmsPage> {
  return apiRequest<CmsPage>(`${base}/pages/${id}/${action}`, { method: 'POST', auth });
}

// Blog -----------------------------------------------------------------------

export function listBlogPosts(query: {
  locale?: CmsLocale;
  status?: ContentStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<BlogPostSummary>> {
  return apiRequest<Page<BlogPostSummary>>(`${base}/blog`, { query, auth });
}

export function getBlogPost(id: string): Promise<BlogPost> {
  return apiRequest<BlogPost>(`${base}/blog/${id}`, { auth });
}

export function createBlogPost(input: BlogPostInput & { locale: CmsLocale }): Promise<BlogPost> {
  return apiRequest<BlogPost>(`${base}/blog`, { method: 'POST', body: input, auth });
}

export function updateBlogPost(id: string, input: Partial<BlogPostInput>): Promise<BlogPost> {
  return apiRequest<BlogPost>(`${base}/blog/${id}`, { method: 'PATCH', body: input, auth });
}

export function setBlogPostStatus(id: string, action: PublishAction): Promise<BlogPost> {
  return apiRequest<BlogPost>(`${base}/blog/${id}/${action}`, { method: 'POST', auth });
}

// FAQs -----------------------------------------------------------------------

export function listFaqs(locale?: CmsLocale): Promise<Faq[]> {
  return apiRequest<Faq[]>(`${base}/faqs`, { query: { locale }, auth });
}

export function createFaq(input: FaqInput): Promise<Faq> {
  return apiRequest<Faq>(`${base}/faqs`, { method: 'POST', body: input, auth });
}

export function updateFaq(id: string, input: Partial<FaqInput>): Promise<Faq> {
  return apiRequest<Faq>(`${base}/faqs/${id}`, { method: 'PATCH', body: input, auth });
}

export function deleteFaq(id: string): Promise<void> {
  return apiRequest<void>(`${base}/faqs/${id}`, { method: 'DELETE', auth });
}

// Testimonials -----------------------------------------------------------------

export function listTestimonials(locale?: CmsLocale): Promise<Testimonial[]> {
  return apiRequest<Testimonial[]>(`${base}/testimonials`, { query: { locale }, auth });
}

/** The API refuses a testimonial unless the person agreed to be quoted. */
export function createTestimonial(input: TestimonialInput): Promise<Testimonial> {
  return apiRequest<Testimonial>(`${base}/testimonials`, {
    method: 'POST',
    body: { ...input, consentConfirmed: true },
    auth,
  });
}

export function updateTestimonial(
  id: string,
  input: Partial<TestimonialInput>,
): Promise<Testimonial> {
  return apiRequest<Testimonial>(`${base}/testimonials/${id}`, {
    method: 'PATCH',
    body: input,
    auth,
  });
}

export function deleteTestimonial(id: string): Promise<void> {
  return apiRequest<void>(`${base}/testimonials/${id}`, { method: 'DELETE', auth });
}

// Media ------------------------------------------------------------------------

export function createCmsUpload(input: {
  contentType: CmsImageType;
  sizeBytes: number;
  fileName?: string;
}): Promise<UploadTicket> {
  return apiRequest<UploadTicket>('/files/uploads', {
    method: 'POST',
    body: { purpose: 'CMS_MEDIA', ...input },
    auth,
  });
}

export function completeCmsUpload(fileId: string): Promise<unknown> {
  return apiRequest(`/files/${fileId}/complete`, { method: 'POST', auth, timeoutMs: 30_000 });
}
